'use client';

import { useEffect, useState, useMemo } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  XCircle,
  Filter,
  RotateCcw,
  TrendingUp,
  BookOpen,
  Calendar,
  Clock,
  Sparkles
} from 'lucide-react';
import { api, StudentAttendanceRecord } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Notification from '../components/Notification';

function getSessionDateKey(sessionDate: string) {
  return sessionDate.slice(0, 10);
}

function formatSessionDate(sessionDate: string) {
  const [year, month, day] = getSessionDateKey(sessionDate).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function StudentAttendance() {
  const { student, user } = useAuth();
  const [records, setRecords] = useState<StudentAttendanceRecord[]>([]);
  const [stats, setStats] = useState({
    totalSessions: 0,
    presentCount: 0,
    absentCount: 0,
    attendanceRate: 0,
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Filtres
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'present' | 'absent'>('all');

  // L'identifiant de l'étudiant connecté
  const studentId = student?.student_id ?? user?.student_id;

  useEffect(() => {
    if (!studentId) {
      setIsLoading(false);
      return;
    }

    let isCurrent = true;
    setIsLoading(true);

    api.getStudentAttendance(studentId)
      .then((data) => {
        if (!isCurrent) return;
        const history = data.attendance_history || [];
        setRecords(history);

        const total = data.total_sessions ?? history.length;
        const present = data.present_count ?? history.filter((r) => r.status === 'present').length;
        const absent = data.absent_count ?? history.filter((r) => r.status === 'absent').length;
        const rate =
          total > 0
            ? (data.attendance_rate ?? Math.round((present / total) * 100))
            : 0;

        setStats({
          totalSessions: total,
          presentCount: present,
          absentCount: absent,
          attendanceRate: rate,
        });
      })
      .catch((loadError: unknown) => {
        if (isCurrent) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load attendance history');
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [studentId]);

  // Liste unique des matières trouvées dans l'historique
  const uniqueCourses = useMemo(() => {
    const list = records.map((r) => r.course_name).filter(Boolean);
    return Array.from(new Set(list));
  }, [records]);

  // Filtrage réactif des enregistrements
  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      // Filtre matière
      if (selectedCourse !== 'all' && record.course_name !== selectedCourse) {
        return false;
      }
      // Filtre date
      if (selectedDate && getSessionDateKey(record.session_date) !== selectedDate) {
        return false;
      }
      // Filtre statut
      if (selectedStatus !== 'all' && record.status !== selectedStatus) {
        return false;
      }
      return true;
    });
  }, [records, selectedCourse, selectedDate, selectedStatus]);

  // Reset les filtres
  const handleResetFilters = () => {
    setSelectedCourse('all');
    setSelectedDate('');
    setSelectedStatus('all');
  };

  const hasActiveFilters = selectedCourse !== 'all' || selectedDate !== '' || selectedStatus !== 'all';

  // Déterminer la couleur du taux d'assiduité
  const getRateColor = (rate: number) => {
    if (rate >= 85) return 'text-[#2f6b4f] dark:text-emerald-400 bg-[#f2f7f4] dark:bg-emerald-950/40 border-[#2f6b4f]/30 dark:border-emerald-800';
    if (rate >= 70) return 'text-[#8a6d1d] dark:text-amber-400 bg-[#faf6ed] dark:bg-amber-950/40 border-[#8a6d1d]/30 dark:border-amber-800';
    return 'text-[#9b2c2c] dark:text-rose-400 bg-[#faf2f2] dark:bg-rose-950/40 border-[#9b2c2c]/30 dark:border-rose-800';
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-[#dbe4f1] pb-5 dark:border-[#28384e]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
            Attendance Record
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
            Attendance history
          </h1>
          <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
            Review your attendance records and overall attendance rate.
          </p>
        </div>
      </header>

      {/* Message d'erreur éventuel */}
      {error && (
        <Notification type="error" message={error} />
      )}

      {/* ═══ CARTES STATISTIQUES (Taux & Compteurs) ═══ */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Taux d'assiduité global */}
        <div className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
              Attendance rate
            </span>
            <div className={`p-2 rounded border ${getRateColor(stats.attendanceRate)}`}>
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white tabular-nums">
              {stats.attendanceRate}%
            </span>
            <span className="text-xs font-medium text-[#5a6065] dark:text-slate-400">
              {stats.attendanceRate >= 80 ? 'Good attendance' : 'Needs attention'}
            </span>
          </div>
          {/* Barre de progression */}
          <div className="mt-3 h-1.5 w-full rounded-full bg-[#edf3ff] dark:bg-[#19273c] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                stats.attendanceRate >= 80 ? 'bg-[#2f6b4f]' : stats.attendanceRate >= 70 ? 'bg-[#8a6d1d]' : 'bg-[#9b2c2c]'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, stats.attendanceRate))}%` }}
            />
          </div>
        </div>

        {/* Compteur d'absences */}
        <div className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
              Total Absences
            </span>
            <div className="p-2 rounded bg-[#faf2f2] dark:bg-rose-950/40 text-[#9b2c2c] dark:text-rose-400 border border-[#9b2c2c]/30 dark:border-rose-900/50">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold tracking-tight text-[#9b2c2c] dark:text-rose-400 tabular-nums">
              {stats.absentCount}
            </span>
            <span className="text-xs font-medium text-[#5a6065] dark:text-slate-400">
              {stats.absentCount === 1 ? 'session missed' : 'sessions missed'}
            </span>
          </div>
          <p className="mt-2 text-xs text-[#7e848a]">
            {stats.absentCount === 0 ? 'No absences recorded' : 'Submit an explanation for your absences'}
          </p>
        </div>

        {/* Attendance validées */}
        <div className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
              Attendance
            </span>
            <div className="p-2 rounded bg-[#f2f7f4] dark:bg-emerald-950/40 text-[#2f6b4f] dark:text-emerald-400 border border-[#2f6b4f]/30 dark:border-emerald-900/50">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold tracking-tight text-[#2f6b4f] dark:text-emerald-400 tabular-nums">
              {stats.presentCount}
            </span>
            <span className="text-xs font-medium text-[#5a6065] dark:text-slate-400">
              sessions attended
            </span>
          </div>
          <p className="mt-2 text-xs text-[#7e848a]">
            Face recognition and verification
          </p>
        </div>

        {/* Total sessions */}
        <div className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
              Total sessions
            </span>
            <div className="p-2 rounded bg-[#ecf3ff] dark:bg-[#234c9e]/30 text-[#234c9e] dark:text-blue-300 border border-[#234c9e]/20 dark:border-[#28384e]">
              <CalendarDays className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white tabular-nums">
              {stats.totalSessions}
            </span>
            <span className="text-xs font-medium text-[#5a6065] dark:text-slate-400">
              sessions total
            </span>
          </div>
          <p className="mt-2 text-xs text-[#7e848a]">
            Records since the start of the academic year
          </p>
        </div>
      </section>

      {/* ═══ BARRE DE FILTRES (Subject / Date / Statut) ═══ */}
      <section className="rounded-md border border-[#dbe4f1] dark:border-[#28384e] bg-white dark:bg-[#101a2b] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5a6065] dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter attendance history</span>
          </div>
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs text-[#234c9e] hover:text-[#152740] dark:text-blue-400 font-semibold cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Filtre Subject */}
          <div>
            <label className="block text-xs font-semibold text-[#5a6065] dark:text-slate-300 mb-1">
              Subject / course
            </label>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="w-full h-10 px-3 rounded border border-[#dbe4f1] bg-[#fafaf8] dark:border-[#28384e] dark:bg-[#080d17] text-sm text-[#1a1c1b] dark:text-slate-200 focus:outline-none focus:border-[#234c9e]"
            >
              <option value="all">All subjects</option>
              {uniqueCourses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          {/* Filtre Date */}
          <div>
            <label htmlFor="attendance-date-filter" className="block text-xs font-semibold text-[#5a6065] dark:text-slate-300 mb-1">
              Specific date
            </label>
            <input
              id="attendance-date-filter"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              onClick={(event) => {
                if (typeof event.currentTarget.showPicker === 'function') {
                  event.currentTarget.showPicker();
                }
              }}
              className="w-full h-10 px-3 rounded border border-[#dbe4f1] bg-[#fafaf8] dark:border-[#28384e] dark:bg-[#080d17] text-sm text-[#1a1c1b] dark:text-slate-200 focus:outline-none focus:border-[#234c9e] cursor-pointer"
            />
          </div>

          {/* Filtre Statut */}
          <div>
            <label className="block text-xs font-semibold text-[#5a6065] dark:text-slate-300 mb-1">
              Attendance status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as any)}
              className="w-full h-10 px-3 rounded border border-[#dbe4f1] bg-[#fafaf8] dark:border-[#28384e] dark:bg-[#080d17] text-sm text-[#1a1c1b] dark:text-slate-200 focus:outline-none focus:border-[#234c9e]"
            >
              <option value="all">All statuses ({records.length})</option>
              <option value="present">Present only ({stats.presentCount})</option>
              <option value="absent">Absents uniquement ({stats.absentCount})</option>
            </select>
          </div>
        </div>
      </section>

      {/* ═══ TABLEAU DE L'HISTORIQUE ═══ */}
      <section className="overflow-hidden rounded-xl border border-[#dbe4f1] bg-white shadow-sm dark:border-[#28384e] dark:bg-[#101a2b]">
        {isLoading ? (
          <div className="flex min-h-60 flex-col items-center justify-center gap-3 p-8">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#234c9e] border-t-transparent" />
            <p className="text-xs text-[#5a6065] dark:text-slate-400">Loading attendance history...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded bg-[#edf3ff] dark:bg-[#19273c] text-[#7e848a] mb-3">
              <CalendarDays className="h-6 w-6" />
            </div>
            <h3 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-slate-200">
              {hasActiveFilters ? 'No sessions match your filters' : 'No attendance history recorded'}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-[#5a6065] dark:text-slate-400">
              {hasActiveFilters
                ? 'Change the subject or date filters to see more results.'
                : 'Sessions will appear here once a professor confirms attendance.'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 rounded text-xs font-semibold text-[#234c9e] hover:text-[#152740] bg-[#ecf3ff] border border-[#234c9e]/20 dark:bg-[#234c9e]/30 dark:text-blue-300 transition-colors cursor-pointer"
              >
                Effacer les filtres
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#dbe4f1] bg-[#fafaf8] dark:border-[#28384e] dark:bg-[#0c1423] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Date</th>
                  <th scope="col" className="px-5 py-3.5">Subject / course</th>
                  <th scope="col" className="px-5 py-3.5">Classe</th>
                  <th scope="col" className="px-5 py-3.5">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dbe4f1] dark:divide-[#28384e]">
                {filteredRecords.map((record) => {
                  const isPresent = record.status === 'present';
                  const StatusIcon = isPresent ? CheckCircle2 : XCircle;

                  const formattedDate = formatSessionDate(record.session_date);

                  return (
                    <tr
                      key={record.attendance_id}
                      className="hover:bg-[#fafaf8] dark:hover:bg-[#19273c]/40 transition-colors"
                    >
                      {/* Date */}
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-[#1a1c1b] dark:text-slate-200 tabular-nums">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-[#7e848a]" />
                          <span>{formattedDate}</span>
                        </div>
                      </td>

                      {/* Cours */}
                      <td className="px-5 py-4 text-[#1a1c1b] dark:text-slate-300">
                        <div className="flex items-center gap-2 font-medium">
                          <BookOpen className="w-4 h-4 text-[#234c9e] dark:text-blue-400" />
                          <span>{record.course_name || 'General course'}</span>
                        </div>
                      </td>

                      {/* Classe */}
                      <td className="px-5 py-4 text-xs text-[#5a6065] dark:text-slate-400">
                        <span className="px-2 py-0.5 rounded border border-[#dbe4f1] bg-[#fafaf8] dark:border-[#28384e] dark:bg-[#080d17] font-medium">
                          {record.class || record.class_name || 'Toute classe'}
                        </span>
                      </td>

                      {/* Statut */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded px-2.5 py-0.5 text-xs font-semibold border ${
                            isPresent
                              ? 'bg-[#f2f7f4] text-[#2f6b4f] border-[#2f6b4f]/30 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-[#faf2f2] text-[#9b2c2c] border-[#9b2c2c]/30 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                          }`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {isPresent ? 'Present' : 'Absent'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
