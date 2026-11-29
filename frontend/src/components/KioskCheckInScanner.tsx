'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import {
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  Pause,
  Play,
  ScanFace,
  ShieldCheck,
  Square,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react';
import { api, AttendanceResult, CheckInRosterStudent } from '../services/api';

interface KioskCheckInScannerProps {
  sessionDate: string;
  courseName: string;
  classId: string;
  disabled?: boolean;
  onSessionStarted?: (sessionId: number) => void;
  onCompleted: (results: AttendanceResult) => void;
  onError?: (message: string) => void;
}

interface ScannerBanner {
  tone: 'waiting' | 'success' | 'info' | 'warning';
  title: string;
  subtitle?: string;
}

interface RecentScanMeta {
  time: string;
  confidence?: number;
}

const dataUrlToFile = (dataUrl: string, filename = `checkin_${Date.now()}.jpg`): File => {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
};

const playCheckInTone = () => {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Ignore audio context errors in restricted environments
  }
};

export default function KioskCheckInScanner({
  sessionDate,
  courseName,
  classId,
  disabled = false,
  onSessionStarted,
  onCompleted,
  onError,
}: KioskCheckInScannerProps) {
  const webcamRef = useRef<Webcam>(null);
  const scanInFlightRef = useRef(false);
  const isMountedRef = useRef(true);

  const [sessionId, setSessionId] = useState<number | null>(null);
  const [totalStudents, setTotalStudents] = useState(0);
  const [checkedInStudents, setCheckedInStudents] = useState<CheckInRosterStudent[]>([]);
  const [pendingStudents, setPendingStudents] = useState<CheckInRosterStudent[]>([]);
  const [recentMeta, setRecentMeta] = useState<Record<number, RecentScanMeta>>({});

  const [isStarting, setIsStarting] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isScanningFrame, setIsScanningFrame] = useState(false);
  const [autoScanEnabled, setAutoScanEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [rosterTab, setRosterTab] = useState<'checked_in' | 'pending'>('checked_in');

  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [banner, setBanner] = useState<ScannerBanner | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const canStartSession = Boolean(sessionDate && courseName.trim() && classId && !disabled);

  const handleStartSession = async () => {
    if (!canStartSession || isStarting) return;

    setIsStarting(true);
    setBanner(null);

    try {
      const payload =
        classId === 'all'
          ? { session_date: sessionDate, course_name: courseName.trim(), all_students: true }
          : { session_date: sessionDate, course_name: courseName.trim(), class_id: Number(classId) };

      const res = await api.startCheckInSession(payload);
      if (!isMountedRef.current) return;

      setSessionId(res.session_id);
      setTotalStudents(res.total_students);
      setCheckedInStudents(res.checked_in_students);
      setPendingStudents(res.pending_students);
      setRecentMeta({});
      setAutoScanEnabled(true);
      setRosterTab('checked_in');
      setBanner({
        tone: 'waiting',
        title: 'Pointeuse prête',
        subtitle: 'Chaque étudiant peut passer devant la caméra pour badger son visage.',
      });
      onSessionStarted?.(res.session_id);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Impossible de démarrer la séance de pointage';
      onError?.(msg);
      setBanner({ tone: 'warning', title: 'Erreur de démarrage', subtitle: msg });
    } finally {
      if (isMountedRef.current) {
        setIsStarting(false);
      }
    }
  };

  const captureAndScan = useCallback(async () => {
    if (
      sessionId === null ||
      !webcamRef.current ||
      !isCameraReady ||
      cameraError ||
      scanInFlightRef.current ||
      isFinishing
    ) {
      return;
    }

    const screenshot = webcamRef.current.getScreenshot();
    if (!screenshot) return;

    scanInFlightRef.current = true;
    setIsScanningFrame(true);

    try {
      const frameFile = dataUrlToFile(screenshot);
      const formData = new FormData();
      formData.append('session_id', String(sessionId));
      formData.append('frame', frameFile);

      const res = await api.scanCheckInFrame(formData);
      if (!isMountedRef.current) return;

      setTotalStudents(res.total_students);
      setCheckedInStudents(res.checked_in_students);
      setPendingStudents(res.pending_students);

      if (res.recognized && res.student) {
        const scannedStudent = res.student;
        const confidencePct =
          scannedStudent.confidence !== undefined
            ? `${Math.round(scannedStudent.confidence * 100)}%`
            : undefined;

        if (!res.already_checked_in && scannedStudent.status === 'present') {
          if (soundEnabled) {
            playCheckInTone();
          }
          setRecentMeta((prev) => ({
            ...prev,
            [scannedStudent.student_id]: {
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              confidence: scannedStudent.confidence,
            },
          }));
          setBanner({
            tone: 'success',
            title: `Pointage validé — ${scannedStudent.name}`,
            subtitle: confidencePct
              ? `Correspondance faciale ${confidencePct} · Étudiant suivant prêt`
              : 'Étudiant suivant prêt',
          });
        } else if (scannedStudent.status === 'absent') {
          setBanner({
            tone: 'warning',
            title: res.message,
            subtitle: 'Statut verrouillé manuellement par un encadrant.',
          });
        } else {
          setBanner({
            tone: 'info',
            title: `${scannedStudent.name} déjà pointé`,
            subtitle: 'Passez à l’étudiant suivant.',
          });
        }
      } else if (res.face_detected && !res.recognized) {
        setBanner({
          tone: 'warning',
          title: 'Visage non reconnu',
          subtitle: res.message,
        });
      } else {
        setBanner((current) =>
          current?.tone === 'success'
            ? current
            : {
                tone: 'waiting',
                title: 'En attente du prochain étudiant...',
                subtitle: 'Positionnez votre visage au centre du cadre.',
              }
        );
      }
    } catch (error) {
      if (!isMountedRef.current) return;
      const msg = error instanceof Error ? error.message : 'Erreur lors de l’analyse du visage';
      setBanner({
        tone: 'warning',
        title: 'Analyse interrompue',
        subtitle: msg,
      });
      setAutoScanEnabled(false);
      onError?.(msg);
    } finally {
      scanInFlightRef.current = false;
      if (isMountedRef.current) {
        setIsScanningFrame(false);
      }
    }
  }, [sessionId, isCameraReady, cameraError, isFinishing, soundEnabled, onError]);

  useEffect(() => {
    if (sessionId === null || !autoScanEnabled || !isCameraReady || cameraError || isFinishing) {
      return;
    }

    const initialTimer = setTimeout(() => {
      void captureAndScan();
    }, 650);

    const interval = setInterval(() => {
      void captureAndScan();
    }, 1500);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [sessionId, autoScanEnabled, isCameraReady, cameraError, isFinishing, captureAndScan]);

  const handleFinishSession = async () => {
    if (sessionId === null || isFinishing) return;
    setAutoScanEnabled(false);
    setIsFinishing(true);

    try {
      const results = await api.finishCheckInSession(sessionId);
      if (!isMountedRef.current) return;
      setSessionId(null);
      onCompleted(results);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Impossible de clôturer la séance';
      onError?.(msg);
    } finally {
      if (isMountedRef.current) {
        setIsFinishing(false);
      }
    }
  };

  if (sessionId === null) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900/50 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600/10 text-brand-600 dark:text-brand-400">
            <ScanFace className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Mode Pointeuse Individuelle (passage étudiant par étudiant)
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              La caméra reste active en continu : chaque étudiant passe tour à tour devant l’objectif pour valider sa présence automatiquement, puis vous clôturez l’appel pour enregistrer les absents.
            </p>
          </div>
        </div>

        {!canStartSession && (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
            Renseignez la date, le nom du cours et la classe ci-dessus pour activer la pointeuse.
          </p>
        )}

        <button
          type="button"
          onClick={handleStartSession}
          disabled={!canStartSession || isStarting}
          className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isStarting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Ouverture de la séance de pointage...</span>
            </>
          ) : (
            <>
              <Camera className="h-5 w-5" />
              <span>Démarrer la Pointeuse IA</span>
            </>
          )}
        </button>
      </div>
    );
  }

  const progressPct = totalStudents > 0 ? Math.round((checkedInStudents.length / totalStudents) * 100) : 0;
  const allCheckedIn = totalStudents > 0 && checkedInStudents.length >= totalStudents;

  const frameBorderClass =
    banner?.tone === 'success'
      ? 'border-[#2f6b4f] shadow-[0_0_24px_rgba(47,107,79,0.45)]'
      : banner?.tone === 'warning'
        ? 'border-[#8a6d1d] shadow-[0_0_20px_rgba(138,109,29,0.35)]'
        : 'border-[#1f3a5f]/80 dark:border-blue-400/80';

  const bannerClasses =
    banner?.tone === 'success'
      ? 'border-[#2f6b4f]/30 bg-[#f2f7f4] text-[#2f6b4f] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100'
      : banner?.tone === 'info'
        ? 'border-[#1f3a5f]/30 bg-[#f2f5f8] text-[#1f3a5f] dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-100'
        : banner?.tone === 'warning'
          ? 'border-[#8a6d1d]/30 bg-[#faf6ed] text-[#8a6d1d] dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100'
          : 'border-[#e2e2de] bg-[#fafaf8] text-[#1a1c1b] dark:border-[#2c3138] dark:bg-[#14171a] dark:text-slate-100';

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-5">
        {/* Live Camera Terminal */}
        <div className="lg:col-span-3 space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-md border border-[#e2e2de] dark:border-[#2c3138] bg-[#1a1c1b]">
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-rose-400">
                <AlertTriangle className="mb-2 h-8 w-8" />
                <p className="font-semibold">Caméra indisponible</p>
                <p className="mt-1 text-xs text-slate-300">{cameraError}</p>
              </div>
            ) : (
              <>
                {!isCameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-300 animate-pulse">
                    Activation de la caméra...
                  </div>
                )}

                <Webcam
                  ref={webcamRef}
                  audio={false}
                  mirrored={true}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.85}
                  videoConstraints={{ width: 1280, height: 720, facingMode: 'user' }}
                  onUserMedia={() => {
                    setIsCameraReady(true);
                    setCameraError(null);
                  }}
                  onUserMediaError={() => {
                    setIsCameraReady(false);
                    setCameraError("Veuillez autoriser l'accès à la webcam dans votre navigateur.");
                  }}
                  className="h-full w-full object-cover"
                />

                {/* Biometric target overlay */}
                {isCameraReady && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div
                      className={`h-48 w-40 sm:h-56 sm:w-44 rounded-lg border-2 transition-all duration-300 ${frameBorderClass}`}
                    />
                  </div>
                )}

                {/* Status badge top-left */}
                <div className="absolute top-3 left-3 flex items-center gap-2 rounded border border-white/15 bg-[#1a1c1b]/80 px-2.5 py-1 text-xs font-semibold text-white">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      autoScanEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  <span>
                    {isScanningFrame
                      ? 'Analyse visage...'
                      : autoScanEnabled
                        ? 'POINTEUSE EN DIRECT'
                        : 'EN PAUSE'}
                  </span>
                </div>

                {/* Audio toggle top-right */}
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  title={soundEnabled ? 'Couper le bip sonore' : 'Activer le bip sonore'}
                  className="absolute top-3 right-3 rounded border border-white/15 bg-[#1a1c1b]/80 p-2 text-white hover:bg-[#1a1c1b] transition"
                >
                  {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
              </>
            )}
          </div>

          {banner && (
            <div role="status" className={`flex items-start gap-3 rounded border px-4 py-3 text-sm ${bannerClasses}`}>
              {banner.tone === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2f6b4f] dark:text-emerald-400" />
              ) : banner.tone === 'info' ? (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1f3a5f] dark:text-sky-400" />
              ) : banner.tone === 'warning' ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8a6d1d] dark:text-amber-400" />
              ) : (
                <ScanFace className="mt-0.5 h-5 w-5 shrink-0 text-[#5a6065]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{banner.title}</p>
                {banner.subtitle && <p className="text-xs opacity-85 mt-0.5">{banner.subtitle}</p>}
              </div>
            </div>
          )}

          {allCheckedIn && (
            <div className="rounded border border-[#2f6b4f]/30 bg-[#f2f7f4] px-4 py-2.5 text-xs font-semibold text-[#2f6b4f] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              Tous les étudiants de la classe sont pointés ! Cliquez sur « Terminer &amp; Enregistrer l’appel » pour finaliser.
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAutoScanEnabled((v) => !v)}
              disabled={!!cameraError || isFinishing}
              className="btn-secondary flex-1 min-w-[150px] flex items-center justify-center gap-2 text-xs sm:text-sm"
            >
              {autoScanEnabled ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Mettre en pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Reprendre auto-scan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void captureAndScan()}
              disabled={!isCameraReady || !!cameraError || isScanningFrame || isFinishing}
              className="btn-secondary flex-1 min-w-[150px] flex items-center justify-center gap-2 text-xs sm:text-sm"
            >
              <ScanFace className="h-4 w-4" />
              <span>Scanner maintenant</span>
            </button>

            <button
              type="button"
              onClick={handleFinishSession}
              disabled={isFinishing}
              className="w-full btn-primary flex items-center justify-center gap-2 bg-[#2f6b4f] hover:bg-[#24543e]"
            >
              {isFinishing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Clôture et enregistrement des absences...</span>
                </>
              ) : (
                <>
                  <Square className="h-4 w-4" />
                  <span>Terminer &amp; Enregistrer l’appel ({checkedInStudents.length}/{totalStudents} présents)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Attendance Tally & Roster */}
        <div className="lg:col-span-2 flex flex-col rounded-md border border-[#e2e2de] bg-white p-4 dark:border-[#2c3138] dark:bg-[#1b1f24]">
          <div className="space-y-2 border-b border-[#e2e2de] pb-3 dark:border-[#2c3138]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
                Progression en direct
              </span>
              <span className="text-sm font-bold tabular-nums text-[#1f3a5f] dark:text-blue-300">
                {checkedInStudents.length} / {totalStudents} ({progressPct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#efefec] dark:bg-[#232830]">
              <div
                className="h-full rounded-full bg-[#2f6b4f] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-3 flex gap-1 rounded border border-[#e2e2de] bg-[#fafaf8] p-1 dark:border-[#2c3138] dark:bg-[#14171a]">
            <button
              type="button"
              onClick={() => setRosterTab('checked_in')}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-semibold transition tabular-nums ${
                rosterTab === 'checked_in'
                  ? 'bg-white text-[#2f6b4f] border border-[#e2e2de] dark:bg-[#232830] dark:border-[#2c3138] dark:text-emerald-300'
                  : 'text-[#5a6065] dark:text-slate-400'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Pointés ({checkedInStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setRosterTab('pending')}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-semibold transition tabular-nums ${
                rosterTab === 'pending'
                  ? 'bg-white text-[#1a1c1b] border border-[#e2e2de] dark:bg-[#232830] dark:border-[#2c3138] dark:text-white'
                  : 'text-[#5a6065] dark:text-slate-400'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              En attente ({pendingStudents.length})
            </button>
          </div>

          <div className="mt-3 max-h-72 flex-1 space-y-2 overflow-y-auto pr-1">
            {rosterTab === 'checked_in' ? (
              checkedInStudents.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#7e848a] dark:text-slate-400">
                  Aucun étudiant pointé pour l’instant.
                </p>
              ) : (
                checkedInStudents.map((student) => {
                  const meta = recentMeta[student.student_id];
                  return (
                    <div
                      key={student.student_id}
                      className="flex items-center justify-between gap-2 rounded border border-[#2f6b4f]/25 bg-[#f2f7f4] px-3 py-2 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/20"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#1a1c1b] dark:text-white">
                          {student.name}
                        </p>
                        <p className="truncate text-[11px] text-[#5a6065] dark:text-slate-400">
                          {student.email}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="inline-flex items-center gap-1 rounded border border-[#2f6b4f]/25 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#2f6b4f] dark:bg-emerald-900/60 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Présent
                        </span>
                        {meta?.time && (
                          <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-[#5a6065] tabular-nums">
                            <Clock className="h-2.5 w-2.5" />
                            {meta.time}
                            {meta.confidence !== undefined
                              ? ` · ${Math.round(meta.confidence * 100)}%`
                              : ''}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )
            ) : pendingStudents.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#7e848a] dark:text-slate-400">
                Tous les étudiants ont badgé !
              </p>
            ) : (
              pendingStudents.map((student) => (
                <div
                  key={student.student_id}
                  className="flex items-center justify-between gap-2 rounded border border-[#e2e2de] bg-[#fafaf8] px-3 py-2 text-xs dark:border-[#2c3138] dark:bg-[#14171a]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#1a1c1b] dark:text-slate-200">
                      {student.name}
                    </p>
                    <p className="truncate text-[11px] text-[#5a6065] dark:text-slate-400">
                      {student.email}
                    </p>
                  </div>
                  <span className="shrink-0 rounded border border-[#e2e2de] bg-white px-2 py-0.5 text-[11px] font-medium text-[#5a6065] dark:border-[#2c3138] dark:bg-[#1b1f24] dark:text-slate-400">
                    En attente
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
