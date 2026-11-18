'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Scan, Calendar, BookOpen,
  GraduationCap, Loader2
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { api, AttendanceResult } from '../services/api';
import FileUpload from '../components/FileUpload';
import Notification from '../components/Notification';
import AttendanceResults from '../components/AttendanceResults';
import WebcamCapture from '../components/WebcamCapture';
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
  const [formData, setFormData] = useState({
    session_date: new Date().toISOString().split('T')[0],
    course_name: '',
    class: '',
  });
  const [classesList, setClassesList] = useState<string[]>([]);
  const [groupPhoto, setGroupPhoto] = useState<File[]>([]);
  const [captureMode, setCaptureMode] = useState<CaptureMode>('webcam');
  const [isLoading, setIsLoading] = useState(false);
  const [processStep, setProcessStep] = useState<ProcessStep>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [results, setResults] = useState<AttendanceResult | null>(null);

  // Charger les classes enregistrées pour faciliter la sélection
  useEffect(() => {
    api.getAllStudents()
      .then((res) => {
        if (res.success && res.students) {
          const unique = [...new Set(res.students.map((s) => s.class).filter(Boolean))];
          setClassesList(unique);
        }
      })
      .catch(() => { });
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

    if (targetStudent?.attendance_id) {
      try {
        await api.updateAttendanceStatus(targetStudent.attendance_id, newStatus);
      } catch (err) {
        console.error('Erreur mise à jour présence:', err);
      }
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
      if (formData.class) {
        data.append('class', formData.class);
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
      className="max-w-3xl mx-auto space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants}>
        <button
          onClick={() => router.back()}
          className="flex items-center text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white mb-4 transition-colors group text-sm"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5 group-hover:-translate-x-0.5 transition-transform" />
          Retour
        </button>

        <div className="flex items-center gap-3 mb-2">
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
                required
              />
            </div>
          </div>

          {/* Classe */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <div className="flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                Classe ciblée (optionnel)
              </div>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formData.class}
                onChange={(e) =>
                  setFormData({ ...formData, class: e.target.value })
                }
                className="input-field flex-1"
                placeholder="Ex : GI-2A (laisser vide pour toute la promo)"
              />
              {classesList.length > 0 && (
                <select
                  onChange={(e) => {
                    if (e.target.value) setFormData({ ...formData, class: e.target.value });
                  }}
                  className="input-field w-36 text-xs"
                  defaultValue=""
                >
                  <option value="" disabled>Classes existantes</option>
                  {classesList.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* ═══ SÉLECTEUR DE MODE & CAPTURE ═══ */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Photo pour Reconnaissance <span className="text-red-500">*</span>
            </label>

            <CaptureModeSwitcher
              mode={captureMode}
              onModeChange={(mode) => {
                setCaptureMode(mode);
                setGroupPhoto([]);
                setProcessStep('idle');
              }}
            />

            {captureMode === 'webcam' ? (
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

          {/* Bouton de validation */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading || groupPhoto.length === 0}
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
    </motion.div>
  );
}
