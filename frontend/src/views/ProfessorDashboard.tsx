'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, CheckCircle2, XCircle, Calendar, Upload, Camera,
  Clock, ArrowRight, BookOpen, GraduationCap, AlertTriangle,
  History, Scan, Eye, UserX, RotateCcw, ChevronRight, Sparkles,
  ExternalLink, Loader2
} from 'lucide-react';
import Link from 'next/link';
import { api, AttendanceResult, AttendanceClassOption } from '../services/api';
import { useAuth } from '../context/AuthContext';
import FileUpload from '../components/FileUpload';
import AttendanceResults from '../components/AttendanceResults';
import WebcamCapture from '../components/WebcamCapture';
import KioskCheckInScanner from '../components/KioskCheckInScanner';
import CaptureModeSwitcher, { CaptureMode } from '../components/CaptureModeSwitcher';
import ProcessStatus, { ProcessStep } from '../components/ProcessStatus';
import Notification from '../components/Notification';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Button } from '../components/ui/button';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

export default function ProfessorDashboard() {
  const { user } = useAuth();

  // Navigation par onglets
  const [activeTab, setActiveTab] = useState<'overview' | 'sessions' | 'absents' | 'live-scan'>('overview');

  // Données
  const [classes, setClasses] = useState<string[]>([]);
  const [assignedClasses, setAssignedClasses] = useState<AttendanceClassOption[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [sessions, setSessions] = useState<any[]>([]);
  const [absents, setAbsents] = useState<any[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  // Filtre classe pour la vue des absents
  const [selectedAbsentClass, setSelectedAbsentClass] = useState<string>('all');

  // Détail d'une séance passée (Modale)
  const [selectedSessionDetail, setSelectedSessionDetail] = useState<any | null>(null);
  const [isLoadingSessionDetail, setIsLoadingSessionDetail] = useState(false);

  // Scan live (Webcam IA)
  const [photo, setPhoto] = useState<File[]>([]);
  const [captureMode, setCaptureMode] = useState<CaptureMode>('kiosk');
  const [kioskSessionActive, setKioskSessionActive] = useState(false);
  const [courseName, setCourseName] = useState<string>(user?.subject || '');
  const [isLoading, setIsLoading] = useState(false);
  const [processStep, setProcessStep] = useState<ProcessStep>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<AttendanceResult | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  // Chargement initial des données
  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setIsLoadingData(true);
    try {
      const [studentsRes, sessionsRes, absentsRes, classOptionsRes] = await Promise.allSettled([
        api.getAllStudents(),
        api.getAttendanceSessions(),
        api.getAbsentsSummary(),
        api.getAttendanceClassOptions(),
      ]);

      if (studentsRes.status === 'fulfilled' && studentsRes.value?.success && studentsRes.value?.students) {
        const unique = [...new Set(studentsRes.value.students.map((s: any) => s.class).filter(Boolean))] as string[];
        setClasses(unique);
      }

      if (classOptionsRes.status === 'fulfilled' && classOptionsRes.value?.success && classOptionsRes.value?.classes) {
        setAssignedClasses(classOptionsRes.value.classes);
        if (classOptionsRes.value.classes.length > 0) {
          setSelectedClassId(String(classOptionsRes.value.classes[0].id));
        }
      }

      if (sessionsRes.status === 'fulfilled' && sessionsRes.value?.success && sessionsRes.value?.sessions) {
        setSessions(sessionsRes.value.sessions);
      }

      if (absentsRes.status === 'fulfilled' && absentsRes.value?.success && absentsRes.value?.absents) {
        setAbsents(absentsRes.value.absents);
      }
    } catch (err) {
      console.error('Erreur chargement dashboard:', err);
    } finally {
      setIsLoadingData(false);
    }
  };

  // Recharger les absents quand la classe change
  const handleFilterAbsentsByClass = async (className: string) => {
    setSelectedAbsentClass(className);
    try {
      const res = await api.getAbsentsSummary(className === 'all' ? undefined : className);
      if (res.success && res.absents) {
        setAbsents(res.absents);
      }
    } catch (err) {
      console.error('Erreur filtrage absents:', err);
    }
  };

  // Ouvrir les détails d'une séance passée
  const handleOpenSessionDetail = async (sessionId: number) => {
    setIsLoadingSessionDetail(true);
    try {
      const data = await api.getSessionDetail(sessionId);
      if (data.success) {
        setSelectedSessionDetail(data);
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Impossible de récupérer la feuille de cette séance',
        });
      }
    } catch (err) {
      console.error('Erreur détails session:', err);
      setNotification({
        type: 'error',
        message: 'Erreur de connexion au serveur',
      });
    } finally {
      setIsLoadingSessionDetail(false);
    }
  };

  // Gestion du Scan IA en direct
  const handlePhotoCaptured = (files: File[]) => {
    setPhoto(files);
    if (files.length > 0) {
      setProcessStep('ready');
      setErrorMessage(null);
    } else {
      setProcessStep('idle');
    }
  };

  const handleToggleStatus = async (studentId: number, currentStatus: 'present' | 'absent') => {
    if (!result) return;
    const newStatus = currentStatus === 'present' ? 'absent' : 'present';

    const targetStudent = currentStatus === 'present'
      ? result.present_students.find((s) => s.student_id === studentId)
      : result.absent_students.find((s) => s.student_id === studentId);

    if (targetStudent?.attendance_id) {
      try {
        await api.updateAttendanceStatus(targetStudent.attendance_id, newStatus);
      } catch (err) {
        console.error('Erreur mise à jour présence:', err);
      }
    }

    if (currentStatus === 'present' && targetStudent) {
      setResult({
        ...result,
        present: Math.max(0, result.present - 1),
        absent: result.absent + 1,
        present_students: result.present_students.filter((s) => s.student_id !== studentId),
        absent_students: [...result.absent_students, { ...targetStudent, status: 'absent' }]
      });
    } else if (currentStatus === 'absent' && targetStudent) {
      setResult({
        ...result,
        present: result.present + 1,
        absent: Math.max(0, result.absent - 1),
        absent_students: result.absent_students.filter((s) => s.student_id !== studentId),
        present_students: [...result.present_students, { ...targetStudent, status: 'present', confidence: 1.0 }]
      });
    }
  };

  const handleVerify = async () => {
    if (!courseName.trim()) {
      setNotification({
        type: 'error',
        message: 'Veuillez saisir le nom de la matière ou du cours.',
      });
      return;
    }

    if (!selectedClassId) {
      setNotification({
        type: 'error',
        message: 'Veuillez sélectionner la classe concernée.',
      });
      return;
    }

    if (!photo.length) {
      setNotification({
        type: 'error',
        message: 'Veuillez d\'abord capturer ou uploader une photo pour lancer la reconnaissance.',
      });
      return;
    }

    const effectiveCourse = courseName.trim();

    setIsLoading(true);
    setResult(null);
    setErrorMessage(null);
    setProcessStep('uploading');

    const timer = setTimeout(() => {
      setProcessStep('analyzing');
    }, 400);

    try {
      const formData = new FormData();
      formData.append('session_date', new Date().toISOString().split('T')[0]);
      formData.append('course_name', effectiveCourse);
      if (selectedClassId === 'all') {
        formData.append('all_students', 'true');
      } else {
        formData.append('class_id', selectedClassId);
      }
      formData.append('group_photo', photo[0]);

      const response = await api.verifyAttendance(formData);
      clearTimeout(timer);

      if (response.success) {
        setResult(response);
        setProcessStep('completed');
        setNotification({
          type: 'success',
          message: `Appel validé avec succès ! ${response.present}/${response.total_students} étudiants présents enregistrés en base de données.`,
        });
        loadDashboardData();
      } else {
        setProcessStep('error');
        setErrorMessage(response.message || 'Erreur lors du traitement');
        setNotification({
          type: 'error',
          message: response.message || 'Erreur lors de la vérification',
        });
      }
    } catch (error) {
      clearTimeout(timer);
      const msg = error instanceof Error ? error.message : 'Erreur de connexion au serveur';
      setProcessStep('error');
      setErrorMessage(msg);
      setNotification({
        type: 'error',
        message: msg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setPhoto([]);
    setResult(null);
    setKioskSessionActive(false);
    setProcessStep('idle');
    setErrorMessage(null);
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="max-w-5xl mx-auto space-y-6 pb-12"
    >
      {/* Toast Notification */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Notification
              type={notification.type}
              message={notification.message}
              onClose={() => setNotification(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ 1. BANNIÈRE PRINCIPALE & LIEN DIRECT SCAN WEBCAM IA ═══ */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-700 via-brand-600 to-indigo-700 p-6 sm:p-8 text-white shadow-lg"
      >
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold text-brand-100 border border-white/20">
              <Sparkles className="w-3.5 h-3.5 text-brand-200" />
              <span>Espace Enseignant • AttendifyAI</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Bonjour, {user?.full_name || 'Professeur'}
            </h1>
            <p className="max-w-xl text-sm text-brand-100">
              {user?.department ? `${user.department} • ` : ''}
              {user?.subject ? `Matière : ${user.subject}` : 'Système de gestion des présences et reconnaissance faciale par IA.'}
            </p>
          </div>

          {/* LIEN DIRECT AVEC LE SCAN WEBCAM IA (TASK 4) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <Link
              href="/professor/verify"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-brand-700 hover:bg-brand-50 text-sm font-bold shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 cursor-pointer group"
            >
              <Camera className="w-4 h-4 text-brand-600 group-hover:scale-110 transition-transform" />
              <span>Lancer le Scan Webcam IA</span>
              <ArrowRight className="w-4 h-4 text-brand-600" />
            </Link>

            <button
              type="button"
              onClick={() => setActiveTab('live-scan')}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold border border-white/20 backdrop-blur-xs transition-colors cursor-pointer"
            >
              <Scan className="w-4 h-4" />
              <span>Scan Direct ici</span>
            </button>
          </div>
        </div>

        <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/5 blur-2xl pointer-events-none" />
      </motion.div>

      {/* ═══ STATS RAPIDES EN HAUT ═══ */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => setActiveTab('sessions')}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs hover:border-brand-300 dark:hover:border-brand-700 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Séances effectuées</span>
            <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400 border border-brand-200 dark:border-brand-900/50">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{sessions.length}</p>
          <p className="mt-1 text-xs text-slate-400 flex items-center gap-1">
            <span>Voir l'historique complet</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </div>

        <div
          onClick={() => setActiveTab('absents')}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs hover:border-red-300 dark:hover:border-red-700 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Absents signalés</span>
            <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400">{absents.length}</p>
          <p className="mt-1 text-xs text-slate-400 flex items-center gap-1">
            <span>Voir les étudiants absents</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </div>

        <div
          onClick={() => setActiveTab('live-scan')}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs hover:border-emerald-300 dark:hover:border-emerald-700 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Classes Actives</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {classes.length > 0 ? `${classes.length} classe(s)` : 'Toute la promo'}
          </p>
          <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
            <span>Faire l'appel maintenant</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </div>
      </motion.div>

      {/* ═══ ONGLETS DU TABLEAU DE BORD ═══ */}
      <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-brand-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Vue d'ensemble</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sessions')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'sessions'
              ? 'bg-brand-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Historique des séances ({sessions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('absents')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'absents'
              ? 'bg-brand-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <UserX className="w-4 h-4" />
          <span>Vue rapide des absents ({absents.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('live-scan')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'live-scan'
              ? 'bg-brand-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Camera className="w-4 h-4" />
          <span>Scan Webcam IA direct</span>
        </button>
      </motion.div>

      {/* ═══ CONTENU DE L'ONGLET : VUE D'ENSEMBLE ═══ */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Quick Actions Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-6 rounded-2xl border border-brand-200 dark:border-brand-900/50 bg-gradient-to-br from-brand-50/50 to-indigo-50/30 dark:from-brand-950/20 dark:to-indigo-950/10 space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-brand-600 text-white">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Appel en Plein Écran (Module Dédié)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Interface complète avec guide pas-à-pas et prévisualisation HD
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Accédez directement au module de vérification faciale IA avec aide ergonomique intégrée et sauvegarde automatique en base de données.
              </p>
              <Link
                href="/professor/verify"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs transition"
              >
                <span>Ouvrir le module d'appel</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                  <Scan className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Scan Rapide Immédiat
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Démarrez la webcam et faites l'appel directement sur cette page
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Pratique pour faire un appel express en début de cours sans quitter le tableau de bord enseignant.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('live-scan')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Activer la caméra directe</span>
              </button>
            </div>
          </div>

          {/* Deux colonnes : Résumé séances récentes & Absents récents */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Dernières séances */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Dernières séances d'appel</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('sessions')}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Tout voir</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {sessions.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">Aucune séance d'appel pour le moment</p>
              ) : (
                <div className="space-y-2.5">
                  {sessions.slice(0, 4).map((s) => (
                    <div
                      key={s.session_id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/20 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {s.course_name}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {s.session_date} • {s.class || 'Toute classe'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          (s.attendance_rate ?? 100) >= 80
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {s.attendance_rate ?? 100}%
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenSessionDetail(s.session_id)}
                          className="h-7 text-xs text-brand-600 hover:text-brand-700 cursor-pointer"
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          Feuille
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Vue rapide des absents */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <UserX className="w-4 h-4 text-red-600 dark:text-red-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Étudiants souvent absents</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('absents')}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Gérer</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {absents.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-500 mb-1" />
                  <p className="font-medium text-slate-700 dark:text-slate-300">Aucun absent enregistré</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {absents.slice(0, 4).map((st) => (
                    <div
                      key={st.student_id}
                      className="p-3 rounded-xl border border-red-100/60 dark:border-red-900/30 bg-red-50/30 dark:bg-red-950/10 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 font-bold flex items-center justify-center text-xs">
                          {st.student_name ? st.student_name.charAt(0).toUpperCase() : 'E'}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                            {st.student_name}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate max-w-[130px]">
                            {st.class || 'Classe générale'}
                          </p>
                        </div>
                      </div>

                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-900/50">
                        {st.total_absences} absence(s)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ CONTENU DE L'ONGLET : VUE RAPIDE DES ABSENTS PAR CLASSE ═══ */}
      {activeTab === 'absents' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
                  <UserX className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Vue rapide des absents par classe
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Repérez instantanément les étudiants qui manquent l'appel dans chaque groupe.
                  </p>
                </div>
              </div>

              {/* Filtre par classe */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500">Filtrer classe :</label>
                <select
                  value={selectedAbsentClass}
                  onChange={(e) => handleFilterAbsentsByClass(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="all">Toutes les classes ({absents.length})</option>
                  {classes.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Liste des absents */}
            {absents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-sm">Aucun étudiant absent à signaler</p>
                <p className="mt-1">Toutes les séances de cette sélection affichent 100% de présence !</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {absents.map((st) => (
                  <div
                    key={st.student_id}
                    className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 shrink-0 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 font-bold flex items-center justify-center text-sm">
                        {st.student_name ? st.student_name.charAt(0).toUpperCase() : 'E'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                          {st.student_name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[140px]">
                          {st.email}
                        </p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {st.class || 'Classe générale'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-900/50">
                        {st.total_absences} abs.
                      </span>
                      {st.last_absence_date && (
                        <p className="text-[10px] text-slate-400 mt-1">
                          Dernier : {st.last_absence_date}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ CONTENU DE L'ONGLET : HISTORIQUE DES SÉANCES PASSÉES ═══ */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Historique des séances d'appel
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Toutes vos séances passées avec taux d'assiduité et accès à la feuille d'appel.
                  </p>
                </div>
              </div>

              <Link
                href="/professor/verify"
                className="text-xs text-brand-600 dark:text-brand-400 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>Nouvel appel</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {sessions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aucune séance d'appel enregistrée pour le moment.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/75 dark:bg-slate-950/50">
                      <TableHead className="text-xs font-semibold uppercase">Date</TableHead>
                      <TableHead className="text-xs font-semibold uppercase">Cours / Matière</TableHead>
                      <TableHead className="text-xs font-semibold uppercase">Classe</TableHead>
                      <TableHead className="text-xs font-semibold uppercase">Assiduité</TableHead>
                      <TableHead className="text-xs font-semibold uppercase">Présents</TableHead>
                      <TableHead className="text-xs font-semibold uppercase text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.map((s) => (
                      <TableRow key={s.session_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <TableCell className="text-xs font-medium">
                          {s.session_date}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {s.course_name}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-medium">
                            {s.class || 'Toute classe'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            (s.attendance_rate ?? 100) >= 80
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}>
                            {s.attendance_rate ?? 100}%
                          </span>
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {s.present_count} / {s.total_students}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenSessionDetail(s.session_id)}
                            className="h-8 text-xs text-brand-600 hover:text-brand-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            Feuille d'appel
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ CONTENU DE L'ONGLET : SCAN WEBCAM IA DIRECT ═══ */}
      {activeTab === 'live-scan' && (
        <div className="space-y-4">
          <ProcessStatus
            step={processStep}
            errorMessage={errorMessage}
            sessionId={result?.session_id}
            stats={result ? {
              total: result.total_students,
              present: result.present,
              absent: result.absent
            } : null}
          />

          {!result ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400">
                    <Camera className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Faire l'appel automatique (Scan Webcam IA)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Prenez une photo de la classe en direct pour enregistrer les présences instantanément.
                    </p>
                  </div>
                </div>

                <Link
                  href="/professor/verify"
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs text-brand-600 dark:text-brand-400 font-semibold hover:underline"
                >
                  <span>Passer en plein écran</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Formulaire Classe & Matière */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Classe ciblée *
                  </label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    disabled={kioskSessionActive}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm focus:outline-none cursor-pointer disabled:opacity-60"
                  >
                    <option value="" disabled>Sélectionner une classe</option>
                    {assignedClasses.map((ac) => (
                      <option key={ac.id} value={ac.id}>
                        {ac.code} ({ac.student_count} étudiants)
                      </option>
                    ))}
                    {assignedClasses.length === 0 && (
                      <option value="" disabled>Aucune classe assignée</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Matière / Cours *
                  </label>
                  <input
                    type="text"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    disabled={kioskSessionActive}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm focus:outline-none disabled:opacity-60"
                    placeholder="Ex : Python, Vision IA..."
                    required
                  />
                </div>
              </div>

              {/* Sélecteur de mode et caméra */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Prise de vue pour reconnaissance *
                </label>

                {!kioskSessionActive && (
                  <CaptureModeSwitcher
                    mode={captureMode}
                    onModeChange={(mode) => {
                      setCaptureMode(mode);
                      setPhoto([]);
                      setProcessStep('idle');
                    }}
                  />
                )}

                {captureMode === 'kiosk' ? (
                  <KioskCheckInScanner
                    sessionDate={new Date().toISOString().split('T')[0]}
                    courseName={courseName}
                    classId={selectedClassId}
                    onSessionStarted={() => {
                      setKioskSessionActive(true);
                      setResult(null);
                      setErrorMessage(null);
                      setNotification(null);
                      setProcessStep('analyzing');
                    }}
                    onCompleted={(completedResults) => {
                      setKioskSessionActive(false);
                      setResult(completedResults);
                      setProcessStep('completed');
                      setNotification({
                        type: 'success',
                        message: `Appel clôturé : ${completedResults.present}/${completedResults.total_students} étudiants présents enregistrés en base de données.`,
                      });
                      loadDashboardData();
                    }}
                    onError={(msg) => {
                      setErrorMessage(msg);
                      setNotification({ type: 'error', message: msg });
                    }}
                  />
                ) : captureMode === 'webcam' ? (
                  <WebcamCapture
                    onCapture={(file) => handlePhotoCaptured([file])}
                    onReset={() => {
                      setPhoto([]);
                      setProcessStep('idle');
                    }}
                  />
                ) : (
                  <FileUpload
                    multiple={false}
                    maxFiles={1}
                    onChange={handlePhotoCaptured}
                    label="Cliquez ou glissez pour uploader une photo de groupe"
                  />
                )}
              </div>

              {captureMode !== 'kiosk' && (
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={isLoading || !photo.length}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Traitement IA & Enregistrement en cours...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Lancer la Reconnaissance & Enregistrer l&apos;Appel</span>
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <AttendanceResults
                results={result}
                onToggleStatus={handleToggleStatus}
              />
              <button
                type="button"
                onClick={resetForm}
                className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                🔄 Réaliser un Nouvel Appel de Présence
              </button>
            </div>
          )}
        </div>
      )}

      {/* ═══ MODALE FEUILLE D'APPEL D'UNE SÉANCE PASSÉE ═══ */}
      <Dialog
        open={selectedSessionDetail !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSessionDetail(null);
        }}
      >
        <DialogContent
          style={{ maxWidth: '780px', width: '92vw' }}
          className="!max-w-[780px] !w-[92vw] max-h-[85vh] overflow-y-auto overflow-x-hidden p-6 sm:rounded-2xl border-slate-200 dark:border-slate-800"
        >
          <DialogHeader className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                <History className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">
                  Feuille d'appel • {selectedSessionDetail?.session?.course || 'Séance'}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Date : {selectedSessionDetail?.session?.date} • Classe : {selectedSessionDetail?.session?.class || 'Générale'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-5 pt-3">
            {/* Stats séance */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-center">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">Présents</span>
                <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {selectedSessionDetail?.present_count ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-center">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">Absents</span>
                <p className="text-xl font-bold text-red-600 dark:text-red-400">
                  {selectedSessionDetail?.absent_count ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-center">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">Total Effectif</span>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {selectedSessionDetail?.total ?? 0}
                </p>
              </div>
            </div>

            {/* Liste Présents / Absents */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                Liste des étudiants de cette séance
              </h4>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                {/* Présents */}
                {selectedSessionDetail?.present_students?.map((st: any) => (
                  <div key={st.student_id} className="p-3 flex items-center justify-between text-xs bg-white dark:bg-slate-900">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{st.name}</span>
                      <span className="text-slate-400 text-[11px]">({st.email})</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      Présent
                    </span>
                  </div>
                ))}

                {/* Absents */}
                {selectedSessionDetail?.absent_students?.map((st: any) => (
                  <div key={st.student_id} className="p-3 flex items-center justify-between text-xs bg-white dark:bg-slate-900">
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{st.name}</span>
                      <span className="text-slate-400 text-[11px]">({st.email})</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
                      Absent
                    </span>
                  </div>
                ))}

                {(!selectedSessionDetail?.present_students?.length && !selectedSessionDetail?.absent_students?.length) && (
                  <p className="p-4 text-center text-xs text-slate-400">Aucun étudiant dans cette feuille d'appel</p>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
