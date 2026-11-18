'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, CheckCircle, Calendar, Upload, Camera } from 'lucide-react';
import { api, AttendanceResult } from '../services/api';
import { useAuth } from '../context/AuthContext';
import FileUpload from '../components/FileUpload';
import AttendanceResults from '../components/AttendanceResults';
import WebcamCapture from '../components/WebcamCapture';
import CaptureModeSwitcher, { CaptureMode } from '../components/CaptureModeSwitcher';
import ProcessStatus, { ProcessStep } from '../components/ProcessStatus';
import Notification from '../components/Notification';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

export default function ProfessorDashboard() {
  const { user } = useAuth();
  const [photo, setPhoto] = useState<File[]>([]);
  const [captureMode, setCaptureMode] = useState<CaptureMode>('webcam');
  const [selectedClass, setSelectedClass] = useState('');
  const [courseName, setCourseName] = useState(user?.subject || '');
  const [isLoading, setIsLoading] = useState(false);
  const [processStep, setProcessStep] = useState<ProcessStep>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<AttendanceResult | null>(null);
  const [classes, setClasses] = useState<string[]>([]);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    loadClasses();
  }, []);

  const loadClasses = async () => {
    try {
      const response = await api.getAllStudents();
      if (response.success && response.students) {
        const uniqueClasses = [...new Set(response.students.map((s) => s.class).filter(Boolean))];
        setClasses(uniqueClasses);
      }
    } catch (error) {
      console.error('Error loading classes:', error);
    }
  };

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
    if (!photo.length || !selectedClass || !courseName) {
      setNotification({
        type: 'error',
        message: 'Veuillez sélectionner une classe, indiquer la matière et capturer une photo',
      });
      return;
    }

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
      formData.append('course_name', courseName);
      formData.append('class', selectedClass);
      formData.append('group_photo', photo[0]);

      const response = await api.verifyAttendance(formData);
      clearTimeout(timer);

      if (response.success) {
        setResult(response);
        setProcessStep('completed');
        setNotification({
          type: 'success',
          message: `Présence enregistrée en BDD (${response.present}/${response.total_students} présents)`,
        });
      } else {
        setProcessStep('error');
        setErrorMessage(response.message || 'Erreur lors du traitement');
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
    setProcessStep('idle');
    setErrorMessage(null);
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants}>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Bienvenue, {user?.professor_name || 'Professeur'}
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          {user?.department && `${user.department} — `}{user?.subject || 'Espace Enseignant & Scan de Présence'}
        </p>
      </motion.div>

      {/* Notifications */}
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

      {/* Quick Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Date du jour</p>
              <p className="text-base font-semibold text-slate-900 dark:text-white">
                {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })}
              </p>
            </div>
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Statut Système</p>
              <p className="text-base font-semibold text-emerald-600 dark:text-emerald-400">Prêt pour l'appel</p>
            </div>
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Classes Actives</p>
              <p className="text-base font-semibold text-slate-900 dark:text-white">{classes.length || 'Toutes'}</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ═══ STATUT DU PROCESSUS IA (STEPPER) ═══ */}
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

      {/* Attendance Verification Section */}
      {!result ? (
        <motion.div variants={itemVariants} className="card p-6">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Faire l'appel automatique (Scan IA)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sélectionnez votre classe, lancez la webcam et enregistrez la présence
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Sélectionner la Classe *
              </label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="input-field"
                required
              >
                <option value="">-- Choisir une classe --</option>
                {classes.map((cls) => (
                  <option key={cls} value={cls}>{cls}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Matière enseignée *
              </label>
              <input
                type="text"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="input-field"
                placeholder="Ex : Python, Intelligence Artificielle..."
                required
              />
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Photo de la Classe (Webcam ou Import) *
            </label>

            <CaptureModeSwitcher
              mode={captureMode}
              onModeChange={(mode) => {
                setCaptureMode(mode);
                setPhoto([]);
                setProcessStep('idle');
              }}
            />

            {captureMode === 'webcam' ? (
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

          <button
            onClick={handleVerify}
            disabled={isLoading || !photo.length || !selectedClass || !courseName}
            className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50 py-3 shadow-md"
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Traitement en cours...</span>
              </>
            ) : (
              <>
                <Upload className="w-5 h-5" />
                <span>Valider et Enregistrer la Présence</span>
              </>
            )}
          </button>
        </motion.div>
      ) : (
        <motion.div variants={itemVariants} className="space-y-4">
          <AttendanceResults 
            results={result}
            onToggleStatus={handleToggleStatus}
          />
          <button 
            onClick={resetForm} 
            className="btn-secondary w-full py-2.5 font-medium"
          >
            🔄 Réaliser un Nouvel Appel de Présence
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}
