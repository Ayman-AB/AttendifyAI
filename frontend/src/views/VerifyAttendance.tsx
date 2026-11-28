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
        message: 'Veuillez choisir une classe ou le périmètre autorisé',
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
      if (formData.class_id === 'all') {
        data.append('all_students', 'true');
      } else {
        data.append('class_id', formData.class_id);
      }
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
      <motion.div variants={itemVariants}>
        <button
          onClick={handleBack}
          className="flex items-center text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white mb-4 transition-colors group text-sm cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5 group-hover:-translate-x-0.5 transition-transform" />
          Retour
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-2">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400">
              <Scan className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Vérifier la Présence par IA
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Module Webcam live ou upload de photo avec persistance automatique en base de données
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="self-start sm:self-center inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 hover:bg-brand-100 dark:bg-brand-950/60 dark:hover:bg-brand-900/40 border border-brand-200 dark:border-brand-800 transition-all shadow-xs cursor-pointer group shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-brand-600 dark:text-brand-400 group-hover:scale-110 transition-transform" />
            <span>Comment ça marche ?</span>
          </button>
        </div>
      </motion.div>

      {/* Notification Toast */}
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
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Grille Date & Nom du cours */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  Date de la séance <span className="text-red-500">*</span>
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
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  Matière / Cours <span className="text-red-500">*</span>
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
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <div className="flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                Classe ciblée <span className="text-red-500">*</span>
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
              {role === 'admin' && (
                <option value="all">Tous les étudiants (administrateur)</option>
              )}
              {classesList.map((classOption) => (
                <option key={classOption.id} value={classOption.id}>
                  {classOption.name} ({classOption.code}) - {classOption.student_count} étudiants
                </option>
              ))}
            </select>
            {classesError ? (
              <p role="alert" className="mt-1 text-sm text-red-600">{classesError}</p>
            ) : !isLoadingClasses && classesList.length === 0 && role !== 'admin' ? (
              <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                Aucune classe avec des étudiants ne vous est assignée.
              </p>
            ) : null}
          </div>

          {/* ═══ SÉLECTEUR DE MODE & CAPTURE ═══ */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Mode de capture / Reconnaissance <span className="text-red-500">*</span>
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
                className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg transition-all"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Traitement IA & Enregistrement en cours...</span>
                  </>
                ) : (
                  <>
                    <Scan className="w-5 h-5" />
                    <span>Lancer la Reconnaissance & Enregistrer</span>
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
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 z-10 space-y-5"
            >
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Comment lancer l'appel IA ?
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Suivez ces 4 étapes simples pour vérifier la présence
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Steps List */}
              <div className="space-y-3">
                {/* Étape 1 */}
                <div className="flex items-start gap-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white text-xs font-bold shadow-xs">
                    1
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      <span>Renseigner la séance</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Indiquez la date du jour, le nom du cours (ex: Vision IA), et sélectionnez la classe ciblée.
                    </p>
                  </div>
                </div>

                {/* Étape 2 */}
                <div className="flex items-start gap-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white text-xs font-bold shadow-xs">
                    2
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      <Camera className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      <span>Prendre ou importer la photo</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Utilisez la <strong>Pointeuse (individuel)</strong> pour que chaque étudiant scanne son visage un par un devant la caméra, ou basculez vers <strong>Photo de groupe</strong> / <strong>Importer une photo</strong>.
                    </p>
                  </div>
                </div>

                {/* Étape 3 */}
                <div className="flex items-start gap-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white text-xs font-bold shadow-xs">
                    3
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      <Scan className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      <span>Lancer la reconnaissance IA</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Cliquez sur le bouton bleu. Le moteur <strong>InsightFace</strong> analyse les visages et les compare aux étudiants enregistrés.
                    </p>
                  </div>
                </div>

                {/* Étape 4 */}
                <div className="flex items-start gap-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white text-xs font-bold shadow-xs">
                    4
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      <UserCheck className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      <span>Vérifier & Ajuster les présences</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Consultez la liste des présents/absents. Cliquez sur n'importe quel étudiant pour basculer manuellement son statut si nécessaire.
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-500/20 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>C'est compris, commencer !</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
