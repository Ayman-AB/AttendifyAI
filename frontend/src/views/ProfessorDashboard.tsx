'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2, XCircle, Upload, Camera,
  Clock, BookOpen, AlertTriangle,
  History, Eye, UserX, RotateCcw, ChevronRight,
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
  const [selectedAbsentClass, setSelectedAbsentClass] = useState<string>('');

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
      const res = await api.getAbsentsSummary(className || undefined);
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
          message: data.message || 'Could not load this session\'s attendance sheet',
        });
      }
    } catch (err) {
      console.error('Erreur détails session:', err);
      setNotification({
        type: 'error',
        message: 'Could not connect to the server',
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
        console.error('Failed to update attendance:', err);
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
        message: 'Enter the subject or course name.',
      });
      return;
    }

    if (!selectedClassId) {
      setNotification({
        type: 'error',
        message: 'Select the class for this session.',
      });
      return;
    }

    if (!photo.length) {
      setNotification({
        type: 'error',
        message: 'Take or upload a photo to start face recognition.',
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
      formData.append('class_id', selectedClassId);
      formData.append('group_photo', photo[0]);

      const response = await api.verifyAttendance(formData);
      clearTimeout(timer);

      if (response.success) {
        setResult(response);
        setProcessStep('completed');
        setNotification({
          type: 'success',
          message: `Attendance saved. ${response.present}/${response.total_students} students marked present.`,
        });
        loadDashboardData();
      } else {
        setProcessStep('error');
        setErrorMessage(response.message || 'Could not process the photo');
        setNotification({
          type: 'error',
          message: response.message || 'Attendance verification failed',
        });
      }
    } catch (error) {
      clearTimeout(timer);
      const msg = error instanceof Error ? error.message : 'Could not connect to the server';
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
      className="mx-auto w-full space-y-6 pb-12"
    >
      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {activeTab === 'overview' ? (
        <div className="mx-auto grid max-w-6xl gap-14 py-6 sm:py-12 lg:grid-cols-[minmax(0,1.65fr)_minmax(16rem,1fr)] lg:items-start lg:gap-20 lg:py-24">
          <section className="max-w-2xl">
            <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">Take attendance</h1>
            <p className="mt-8 max-w-lg text-lg leading-8 text-[#5a6065] dark:text-slate-300">
              Choose a class and course to begin. Then scan the students and review the attendance sheet.
            </p>
            <Link href="/professor/verify" className="mt-9 inline-flex min-h-[72px] items-center rounded bg-[#234c9e] px-5 font-semibold text-white hover:bg-[#193e87]">
              Start guided attendance
            </Link>
            <button type="button" onClick={() => setActiveTab('live-scan')} className="block mt-4 min-h-11 text-base text-[#234c9e] underline underline-offset-4 dark:text-blue-300">
            Open quick scan
          </button>
          </section>

          <nav aria-label="Class records" className="lg:pt-3">
            <h2 className="mb-4 font-serif text-xl font-semibold">Class records</h2>
            <div className="divide-y divide-[#dbe4f1] border-y border-[#dbe4f1] dark:divide-[#28384e] dark:border-[#28384e]">
              <Link href="/professor/classes" className="flex min-h-[72px] items-center justify-between gap-4 py-3 hover:underline">
                My classes <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <button type="button" onClick={() => setActiveTab('sessions')} className="flex min-h-[72px] w-full items-center justify-between gap-4 py-3 hover:underline">
                Session history <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setActiveTab('absents')} className="flex min-h-[72px] w-full items-center justify-between gap-4 py-3 hover:underline">
                Absent students <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </nav>


        </div>
      ) : (
        <button type="button" onClick={() => setActiveTab('overview')} className="min-h-11 text-sm font-semibold text-[#234c9e] underline underline-offset-4 dark:text-blue-300">
          Back to dashboard
        </button>
      )}

      {/* ═══ CONTENU DE L'ONGLET : VUE RAPIDE DES ABSENTS PAR CLASSE ═══ */}
      {activeTab === 'absents' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#dbe4f1] dark:border-[#28384e] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded bg-[#faf2f2] dark:bg-rose-950/40 text-[#9b2c2c] dark:text-rose-400">
                  <UserX className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#1a1c1b] dark:text-white">
                    Absences by class
                  </h2>
                  <p className="text-xs text-[#5a6065] dark:text-slate-400">
                    Review absent students by class.
                  </p>
                </div>
              </div>

              {/* Filtre par classe */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-[#5a6065]">Filter by class:</label>
                <select
                  value={selectedAbsentClass}
                  onChange={(e) => handleFilterAbsentsByClass(e.target.value)}
                  className="h-9 px-3 rounded border border-[#dbe4f1] dark:border-[#28384e] bg-[#fafaf8] dark:bg-[#080d17] text-xs font-medium text-[#1a1c1b] dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="">Filter by class</option>
                  {classes.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Liste des absents */}
            {absents.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#5a6065] dark:text-slate-400">
                <CheckCircle2 className="w-8 h-8 mx-auto text-[#2f6b4f] mb-2" />
                <p className="font-serif font-semibold text-[#1a1c1b] dark:text-slate-200 text-sm">No absent students to report</p>
                <p className="mt-1">Attendance was 100% across the selected sessions.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {absents.map((st) => (
                  <div
                    key={st.student_id}
                    className="p-4 rounded border border-[#dbe4f1] dark:border-[#28384e] bg-[#fafaf8] dark:bg-[#080d17] flex items-start justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 shrink-0 rounded bg-[#ecf3ff] text-[#234c9e] border border-[#234c9e]/20 dark:bg-[#234c9e]/30 dark:text-blue-300 font-bold flex items-center justify-center text-xs">
                        {st.student_name ? st.student_name.charAt(0).toUpperCase() : 'E'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#1a1c1b] dark:text-white leading-tight">
                          {st.student_name}
                        </p>
                        <p className="text-xs text-[#5a6065] dark:text-slate-400 mt-0.5 truncate max-w-[140px]">
                          {st.email}
                        </p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded border border-[#dbe4f1] bg-white dark:border-[#28384e] dark:bg-[#101a2b] text-[10px] font-medium text-[#5a6065] dark:text-slate-300">
                          {st.class || 'General class'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-[#faf2f2] text-[#9b2c2c] dark:bg-rose-950 dark:text-rose-300 border border-[#9b2c2c]/30 dark:border-rose-900/50 tabular-nums">
                        {st.total_absences} abs.
                      </span>
                      {st.last_absence_date && (
                        <p className="text-[10px] text-[#7e848a] mt-1 tabular-nums">
                          Last absence: {st.last_absence_date}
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
          <div className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#dbe4f1] dark:border-[#28384e] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded bg-[#ecf3ff] dark:bg-[#234c9e]/30 text-[#234c9e] dark:text-blue-300">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#1a1c1b] dark:text-white">
                    Attendance session history
                  </h2>
                  <p className="text-xs text-[#5a6065] dark:text-slate-400">
                    Review past sessions, attendance rates, and attendance sheets.
                  </p>
                </div>
              </div>

              <Link
                href="/professor/verify"
                className="text-xs text-[#234c9e] dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>Take attendance</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {sessions.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#7e848a]">
                No attendance sessions recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded border border-[#dbe4f1] dark:border-[#28384e]">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#fafaf8] dark:bg-[#0c1423]">
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em]">Date</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em]">Course / subject</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em]">Class</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em]">Attendance rate</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em]">Present</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em] text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.map((s) => (
                      <TableRow key={s.session_id} className="hover:bg-[#fafaf8] dark:hover:bg-[#19273c]/40">
                        <TableCell className="text-xs font-medium tabular-nums">
                          {s.session_date}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-semibold text-[#1a1c1b] dark:text-slate-200">
                            {s.course_name}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="px-2 py-0.5 rounded border border-[#dbe4f1] bg-[#fafaf8] dark:border-[#28384e] dark:bg-[#080d17] font-medium">
                            {s.class || 'All classes'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold tabular-nums ${
                            (s.attendance_rate ?? 100) >= 80
                              ? 'border-[#2f6b4f]/30 bg-[#f2f7f4] text-[#2f6b4f] dark:bg-emerald-950 dark:text-emerald-300'
                              : 'border-[#8a6d1d]/30 bg-[#faf6ed] text-[#8a6d1d] dark:bg-amber-950 dark:text-amber-300'
                          }`}>
                            {s.attendance_rate ?? 100}%
                          </span>
                        </TableCell>
                        <TableCell className="text-xs font-mono tabular-nums">
                          {s.present_count} / {s.total_students}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenSessionDetail(s.session_id)}
                            className="h-8 text-xs text-[#234c9e] hover:text-[#152740] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            Attendance sheet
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
            <div className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#dbe4f1] dark:border-[#28384e] pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded bg-[#ecf3ff] dark:bg-[#234c9e]/30 text-[#234c9e] dark:text-blue-300">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-serif text-lg font-bold text-[#1a1c1b] dark:text-white">
                      Take attendance with the camera
                    </h2>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">
                      Take a live photo of the class to record attendance.
                    </p>
                  </div>
                </div>

                <Link
                  href="/professor/verify"
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#234c9e] dark:text-blue-400 font-semibold hover:underline"
                >
                  <span>Open full screen</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Formulaire Classe & Subject */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Class *
                  </label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    disabled={kioskSessionActive}
                    className="input-field cursor-pointer disabled:opacity-60"
                  >
                    <option value="" disabled>Select a class</option>
                    {assignedClasses.map((ac) => (
                      <option key={ac.id} value={ac.id}>
                        {ac.code} ({ac.student_count} students)
                      </option>
                    ))}
                    {assignedClasses.length === 0 && (
                      <option value="" disabled>No classes assigned</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Subject / course *
                  </label>
                  <input
                    type="text"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    disabled={kioskSessionActive}
                    className="input-field disabled:opacity-60"
                    placeholder="e.g., Python or Computer Vision"
                    required
                  />
                </div>
              </div>

              {/* Sélecteur de mode et caméra */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                  Capture mode *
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
                        message: `Attendance complete: ${completedResults.present}/${completedResults.total_students} students marked present.`,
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
                    label="Click or drop a group photo here"
                  />
                )}
              </div>

              {captureMode !== 'kiosk' && (
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={isLoading || !photo.length}
                  className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying and saving attendance...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Verify and save attendance</span>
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
                className="w-full btn-secondary cursor-pointer"
              >
                Start a new attendance session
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
          className="!max-w-[780px] !w-[92vw] max-h-[85vh] overflow-y-auto overflow-x-hidden p-6 rounded-md border-[#dbe4f1] dark:border-[#28384e]"
        >
          <DialogHeader className="border-b border-[#dbe4f1] pb-4 dark:border-[#28384e]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded bg-[#ecf3ff] text-[#234c9e] dark:bg-[#234c9e]/30 dark:text-blue-300">
                <History className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="font-serif text-xl font-bold text-[#1a1c1b] dark:text-white">
                  Attendance sheet • {selectedSessionDetail?.session?.course || 'Session'}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#5a6065] mt-0.5 tabular-nums">
                  Date: {selectedSessionDetail?.session?.date} • Class: {selectedSessionDetail?.session?.class || 'General'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-5 pt-3">
            {/* Stats séance */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded border border-[#2f6b4f]/30 dark:border-emerald-900 bg-[#f2f7f4] dark:bg-emerald-950/30 text-center">
                <span className="text-[11px] font-semibold text-[#2f6b4f] uppercase tracking-[0.04em]">Present</span>
                <p className="mt-1 font-serif text-xl font-bold text-[#2f6b4f] dark:text-emerald-400 tabular-nums">
                  {selectedSessionDetail?.present_count ?? 0}
                </p>
              </div>
              <div className="p-3 rounded border border-[#9b2c2c]/30 dark:border-rose-900 bg-[#faf2f2] dark:bg-rose-950/30 text-center">
                <span className="text-[11px] font-semibold text-[#9b2c2c] uppercase tracking-[0.04em]">Absent</span>
                <p className="mt-1 font-serif text-xl font-bold text-[#9b2c2c] dark:text-rose-400 tabular-nums">
                  {selectedSessionDetail?.absent_count ?? 0}
                </p>
              </div>
              <div className="p-3 rounded border border-[#dbe4f1] dark:border-[#28384e] bg-[#fafaf8] dark:bg-[#080d17] text-center">
                <span className="text-[11px] font-semibold text-[#5a6065] uppercase tracking-[0.04em]">Total students</span>
                <p className="mt-1 font-serif text-xl font-bold text-[#1a1c1b] dark:text-white tabular-nums">
                  {selectedSessionDetail?.total ?? 0}
                </p>
              </div>
            </div>

            {/* Liste Present / Absents */}
            <div className="space-y-3">
              <h4 className="text-[11px] font-bold uppercase text-[#7e848a] tracking-[0.08em]">
                Students in this session
              </h4>

              <div className="divide-y divide-[#dbe4f1] dark:divide-[#28384e] border border-[#dbe4f1] dark:border-[#28384e] rounded overflow-hidden max-h-60 overflow-y-auto">
                {/* Present */}
                {selectedSessionDetail?.present_students?.map((st: any) => (
                  <div key={st.student_id} className="p-3 flex items-center justify-between text-xs bg-white dark:bg-[#101a2b]">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2f6b4f] shrink-0" />
                      <span className="font-semibold text-[#1a1c1b] dark:text-slate-200">{st.name}</span>
                      <span className="text-[#7e848a] text-[11px]">({st.email})</span>
                    </div>
                    <span className="px-2 py-0.5 rounded border border-[#2f6b4f]/30 text-[10px] font-bold bg-[#f2f7f4] text-[#2f6b4f] dark:bg-emerald-950 dark:text-emerald-300">
                      Present
                    </span>
                  </div>
                ))}

                {/* Absents */}
                {selectedSessionDetail?.absent_students?.map((st: any) => (
                  <div key={st.student_id} className="p-3 flex items-center justify-between text-xs bg-white dark:bg-[#101a2b]">
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4 text-[#9b2c2c] shrink-0" />
                      <span className="font-semibold text-[#1a1c1b] dark:text-slate-200">{st.name}</span>
                      <span className="text-[#7e848a] text-[11px]">({st.email})</span>
                    </div>
                    <span className="px-2 py-0.5 rounded border border-[#9b2c2c]/30 text-[10px] font-bold bg-[#faf2f2] text-[#9b2c2c] dark:bg-rose-950 dark:text-rose-300">
                      Absent
                    </span>
                  </div>
                ))}

                {(!selectedSessionDetail?.present_students?.length && !selectedSessionDetail?.absent_students?.length) && (
                  <p className="p-4 text-center text-xs text-[#7e848a]">No students on this attendance sheet</p>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
