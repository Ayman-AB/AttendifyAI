'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Scan, Calendar, BookOpen,
  GraduationCap, Loader2, HelpCircle, X,
  Camera, Sparkles, UserCheck, CheckCircle2
} from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';
import { api, AttendanceClassOption, AttendanceResult } from '../services/api';
import { useAuth } from '../context/AuthContext';
import FileUpload from '../components/FileUpload';
import Notification from '../components/Notification';
import AttendanceResults from '../components/AttendanceResults';
import WebcamCapture from '../components/WebcamCapture';
import KioskCheckInScanner from '../components/KioskCheckInScanner';
import CaptureModeSwitcher, { CaptureMode } from '../components/CaptureModeSwitcher';
import ProcessStatus, { ProcessStep } from '../components/ProcessStatus';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

export default function VerifyAttendance() {
  const router = useRouter();
  const { role } = useAuth();
  const pathname = usePathname();

  const handleBack = () => {
    if (pathname.startsWith('/professor')) {
      router.push('/professor');
    } else if (pathname.startsWith('/admin')) {
      router.push('/admin');
    } else {
      router.back();
    }
  };
  const [formData, setFormData] = useState({
    session_date: new Date().toISOString().split('T')[0],
    course_name: '',
    class_id: '',
  });
  const [classesList, setClassesList] = useState<AttendanceClassOption[]>([]);
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);
  const [classesError, setClassesError] = useState<string | null>(null);
  const [groupPhoto, setGroupPhoto] = useState<File[]>([]);
  const [captureMode, setCaptureMode] = useState<CaptureMode>('kiosk');
  const [kioskSessionActive, setKioskSessionActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [processStep, setProcessStep] = useState<ProcessStep>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [results, setResults] = useState<AttendanceResult | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    let active = true;
    api.getAttendanceClassOptions()
      .then((res) => {
        if (active) {
          setClassesList(res.classes);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setClassesError(error instanceof Error ? error.message : 'Could not load assigned classes.');
        }
      })
      .finally(() => {
        if (active) setIsLoadingClasses(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePhotoSelected = (files: File[]) => {
    setGroupPhoto(files);
    if (files.length > 0) {
      setProcessStep('ready');
      setErrorMessage(null);
    } else {
      setProcessStep('idle');
    }
  };

  const handleToggleStatus = async (studentId: number, currentStatus: 'present' | 'absent') => {
    if (!results) return;
    const newStatus = currentStatus === 'present' ? 'absent' : 'present';

    const targetStudent = currentStatus === 'present'
      ? results.present_students.find((s) => s.student_id === studentId)
      : results.absent_students.find((s) => s.student_id === studentId);

    if (!targetStudent?.attendance_id) {
      setNotification({
        type: 'error',
        message: 'Impossible de mettre à jour cette présence',
      });
      return;
    }

    try {
      await api.updateAttendanceStatus(targetStudent.attendance_id, newStatus);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erreur mise à jour présence',
      });
      return;
    }

    // Mise à jour de l'état réactif dans l'UI
    if (currentStatus === 'present' && targetStudent) {
      setResults({
        ...results,
        present: Math.max(0, results.present - 1),
        absent: results.absent + 1,
        present_students: results.present_students.filter((s) => s.student_id !== studentId),
        absent_students: [...results.absent_students, { ...targetStudent, status: 'absent' }]
      });
    } else if (currentStatus === 'absent' && targetStudent) {
      setResults({
        ...results,
        present: results.present + 1,
        absent: Math.max(0, results.absent - 1),
        absent_students: results.absent_students.filter((s) => s.student_id !== studentId),
        present_students: [...results.present_students, { ...targetStudent, status: 'present', confidence: 1.0 }]
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.session_date || !formData.course_name) {
      setNotification({
        type: 'error',
        message: 'Veuillez remplir la date et le nom du cours',
      });
      return;
    }

    if (!formData.class_id) {
      setNotification({
        type: 'error',
        message: 'Veuillez choisir une classe',
      });
      return;
    }

    if (groupPhoto.length === 0) {
      setNotification({
        type: 'error',
        message: captureMode === 'webcam'
          ? 'Veuillez d\'abord capturer une photo avec la webcam'
          : 'Veuillez sélectionner ou glisser une photo de groupe',
      });
      return;
    }

    setIsLoading(true);
    setNotification(null);
    setResults(null);
    setErrorMessage(null);
    setProcessStep('uploading');

    const analyzeTimer = setTimeout(() => {
      setProcessStep('analyzing');
    }, 400);

    try {
      const data = new FormData();
      data.append('session_date', formData.session_date);
      data.append('course_name', formData.course_name);
      data.append('class_id', formData.class_id);
      data.append('group_photo', groupPhoto[0]);

      const response = await api.verifyAttendance(data);
      clearTimeout(analyzeTimer);

      if (response.success) {
        setResults(response);
        setProcessStep('completed');
        setNotification({
          type: 'success',
          message: `Présence enregistrée en BDD : ${response.present}/${response.total_students} étudiants présents`,
        });
      } else {
        setProcessStep('error');
        setErrorMessage(response.message || 'Erreur lors du traitement');
        setNotification({
          type: 'error',
          message: response.message || 'Erreur lors de la vérification',
        });
      }
    } catch (error) {
      clearTimeout(analyzeTimer);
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

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={`${captureMode === 'kiosk' ? 'max-w-5xl' : 'max-w-3xl'} mx-auto space-y-6 transition-all`}
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="border-b border-[#e2e2de] pb-5 dark:border-[#2c3138]">
        <button
          onClick={handleBack}
          className="flex items-center text-[#5a6065] dark:text-slate-400 hover:text-[#1a1c1b] dark:hover:text-white mb-4 transition-colors group text-xs font-semibold uppercase tracking-[0.06em] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1.5 group-hover:-translate-x-0.5 transition-transform" />
          Retour
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded bg-[#f2f5f8] dark:bg-[#1f3a5f]/30 text-[#1f3a5f] dark:text-blue-300">
              <Scan className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
                Biometric Verification
              </p>
              <h1 className="font-serif text-2xl font-bold text-[#1a1c1b] dark:text-white">
                Vérifier la Présence par IA
              </h1>
              <p className="text-sm text-[#5a6065] dark:text-slate-400">
                Module Webcam live ou upload de photo avec persistance automatique en base de données
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="self-start sm:self-center inline-flex items-center gap-2 px-3.5 py-2 rounded text-xs font-semibold text-[#1f3a5f] dark:text-blue-300 bg-[#f2f5f8] hover:bg-[#e5ecf4] dark:bg-[#1f3a5f]/30 dark:hover:bg-[#1f3a5f]/50 border border-[#1f3a5f]/20 dark:border-[#2c3138] transition-colors cursor-pointer group shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-[#1f3a5f] dark:text-blue-400 group-hover:scale-105 transition-transform" />
            <span>Comment ça marche ?</span>
          </button>
        </div>
      </motion.div>

      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {/* ═══ STATUT DU PROCESSUS IA (STEPPER VISUEL) ═══ */}
      <ProcessStatus
        step={processStep}
        errorMessage={errorMessage}
        sessionId={results?.session_id}
        stats={results ? {
          total: results.total_students,
          present: results.present,
          absent: results.absent
        } : null}
      />

      {/* Formulaire */}
      <motion.div variants={itemVariants} className="card p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4 border-b border-[#e2e2de] pb-5 dark:border-[#2c3138]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7e848a] dark:text-slate-400">
              Section 1 · Session Specification
            </p>
            {/* Grille Date & Nom du cours */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Date de la séance <span className="text-[#9b2c2c]">*</span>
                  </div>
                </label>
                <input
                  type="date"
                  value={formData.session_date}
                  onChange={(e) =>
                    setFormData({ ...formData, session_date: e.target.value })
                  }
                  className="input-field"
                  disabled={kioskSessionActive}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Matière / Cours <span className="text-[#9b2c2c]">*</span>
                  </div>
                </label>
                <input
                  type="text"
                  value={formData.course_name}
                  onChange={(e) =>
                    setFormData({ ...formData, course_name: e.target.value })
                  }
                  className="input-field"
                  placeholder="Ex : Python, IA & Vision..."
                  disabled={kioskSessionActive}
                  required
                />
              </div>
            </div>

            {/* Classe */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  Classe ciblée <span className="text-[#9b2c2c]">*</span>
                </div>
              </label>
              <select
                value={formData.class_id}
                onChange={(e) => setFormData({ ...formData, class_id: e.target.value })}
                className="input-field"
                required
                disabled={kioskSessionActive || isLoadingClasses || !!classesError}
              >
                <option value="">
                  {isLoadingClasses ? 'Chargement des classes...' : 'Choisir une classe'}
                </option>
                {classesList.map((classOption) => (
                  <option key={classOption.id} value={classOption.id}>
                    {classOption.name} ({classOption.code}) - {classOption.student_count} étudiants
                  </option>
                ))}
              </select>
              {classesError ? (
                <Notification type="error" message={classesError} />
              ) : !isLoadingClasses && classesList.length === 0 && role !== 'admin' ? (
                <Notification type="info" message="Aucune classe avec des étudiants ne vous est assignée." />
              ) : null}
            </div>
          </div>

          {/* ═══ SÉLECTEUR DE MODE & CAPTURE ═══ */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7e848a] dark:text-slate-400">
              Section 2 · Optical Capture
            </p>
            <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-2">
              Mode de capture / Reconnaissance <span className="text-[#9b2c2c]">*</span>
            </label>

            {!kioskSessionActive && (
              <CaptureModeSwitcher
                mode={captureMode}
                onModeChange={(mode) => {
                  setCaptureMode(mode);
                  setGroupPhoto([]);
                  setProcessStep('idle');
                }}
              />
            )}

            {captureMode === 'kiosk' ? (
              <KioskCheckInScanner
                sessionDate={formData.session_date}
                courseName={formData.course_name}
                classId={formData.class_id}
                disabled={isLoadingClasses || !!classesError}
                onSessionStarted={() => {
                  setKioskSessionActive(true);
                  setResults(null);
                  setErrorMessage(null);
                  setNotification(null);
                  setProcessStep('analyzing');
                }}
                onCompleted={(completedResults) => {
                  setKioskSessionActive(false);
                  setResults(completedResults);
                  setProcessStep('completed');
                  setNotification({
                    type: 'success',
                    message: `Séance terminée : ${completedResults.present}/${completedResults.total_students} étudiants présents enregistrés en BDD`,
                  });
                }}
                onError={(msg) => {
                  setErrorMessage(msg);
                  setNotification({ type: 'error', message: msg });
                }}
              />
            ) : captureMode === 'webcam' ? (
              <WebcamCapture
                onCapture={(file) => handlePhotoSelected([file])}
                onReset={() => {
                  setGroupPhoto([]);
                  setProcessStep('idle');
                }}
              />
            ) : (
              <FileUpload
                multiple={false}
                onChange={handlePhotoSelected}
                label="Cliquez ou glissez pour téléverser la photo de groupe"
              />
            )}
          </div>

          {captureMode !== 'kiosk' && (
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading || isLoadingClasses || !!classesError || groupPhoto.length === 0}
                className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Traitement IA &amp; Enregistrement en cours...</span>
                  </>
                ) : (
                  <>
                    <Scan className="w-4 h-4" />
                    <span>Lancer la Reconnaissance &amp; Enregistrer</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>
      </motion.div>

      {/* ═══ RÉSULTATS DÉTAILLÉS AVEC GESTION DU STATUT ═══ */}
      <AnimatePresence>
        {results && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <AttendanceResults
              results={results}
              onToggleStatus={handleToggleStatus}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ POP-UP GUIDE D'UTILISATION ═══ */}
      <AnimatePresence>
        {showGuideModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowGuideModal(false)}
              className="fixed inset-0 bg-[#1a1a1a]/30 backdrop-blur-[2px] transition-opacity"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full max-w-lg overflow-hidden rounded-md bg-white dark:bg-[#1b1f24] border border-[#e2e2de] dark:border-[#2c3138] shadow-xl p-6 z-10 space-y-5"
            >
              {/* Header */}
              <div className="flex items-start justify-between border-b border-[#e2e2de] pb-4 dark:border-[#2c3138]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded bg-[#f2f5f8] text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300 border border-[#1f3a5f]/20">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#1a1c1b] dark:text-white">
                      Comment lancer l&apos;appel IA ?
                    </h3>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">
                      Suivez ces 4 étapes simples pour vérifier la présence
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="rounded p-1.5 text-[#7e848a] hover:text-[#1a1c1b] dark:hover:text-slate-200 hover:bg-[#efefec] dark:hover:bg-[#232830] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Steps List */}
              <div className="space-y-3">
                {/* Étape 1 */}
                <div className="flex items-start gap-3.5 p-3 rounded bg-[#fafaf8] dark:bg-[#14171a] border border-[#e2e2de] dark:border-[#2c3138]">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#1f3a5f] text-white text-xs font-bold tabular-nums">
                    1
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1a1c1b] dark:text-slate-200">
                      <Calendar className="w-3.5 h-3.5 text-[#1f3a5f] dark:text-blue-400" />
                      <span>Renseigner la séance</span>
                    </div>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">
                      Indiquez la date du jour, le nom du cours (ex: Vision IA), et sélectionnez la classe ciblée.
                    </p>
                  </div>
                </div>

                {/* Étape 2 */}
                <div className="flex items-start gap-3.5 p-3 rounded bg-[#fafaf8] dark:bg-[#14171a] border border-[#e2e2de] dark:border-[#2c3138]">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#1f3a5f] text-white text-xs font-bold tabular-nums">
                    2
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1a1c1b] dark:text-slate-200">
                      <Camera className="w-3.5 h-3.5 text-[#1f3a5f] dark:text-blue-400" />
                      <span>Prendre ou importer la photo</span>
                    </div>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">
                      Utilisez la <strong>Pointeuse (individuel)</strong> pour que chaque étudiant scanne son visage un par un devant la caméra, ou basculez vers <strong>Photo de groupe</strong> / <strong>Importer une photo</strong>.
                    </p>
                  </div>
                </div>

                {/* Étape 3 */}
                <div className="flex items-start gap-3.5 p-3 rounded bg-[#fafaf8] dark:bg-[#14171a] border border-[#e2e2de] dark:border-[#2c3138]">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#1f3a5f] text-white text-xs font-bold tabular-nums">
                    3
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1a1c1b] dark:text-slate-200">
                      <Scan className="w-3.5 h-3.5 text-[#1f3a5f] dark:text-blue-400" />
                      <span>Lancer la reconnaissance IA</span>
                    </div>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">
                      Cliquez sur le bouton principal. Le moteur <strong>InsightFace</strong> analyse les visages et les compare aux étudiants enregistrés.
                    </p>
                  </div>
                </div>

                {/* Étape 4 */}
                <div className="flex items-start gap-3.5 p-3 rounded bg-[#fafaf8] dark:bg-[#14171a] border border-[#e2e2de] dark:border-[#2c3138]">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#1f3a5f] text-white text-xs font-bold tabular-nums">
                    4
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1a1c1b] dark:text-slate-200">
                      <UserCheck className="w-3.5 h-3.5 text-[#1f3a5f] dark:text-blue-400" />
                      <span>Vérifier &amp; Ajuster les présences</span>
                    </div>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">
                      Consultez la liste des présents/absents. Cliquez sur n&apos;importe quel étudiant pour basculer manuellement son statut si nécessaire.
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full btn-primary flex items-center justify-center gap-2 py-2.5 px-4 text-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>C&apos;est compris, commencer !</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
