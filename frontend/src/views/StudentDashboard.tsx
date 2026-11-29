'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { api, StudentAttendanceRecord, StudentCourseStat } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Notification from '../components/Notification';

interface AttendanceSummary {
  total_sessions: number;
  present_count: number;
  absent_count: number;
  excused_count: number;
  attendance_rate: number;
  class_name: string;
  course_stats: StudentCourseStat[];
  recent_sessions: StudentAttendanceRecord[];
}

export default function StudentDashboard() {
  const { student, user, isLoading: isAuthLoading, error: authError } = useAuth();
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const studentId = student?.student_id ?? user?.student_id;

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (!studentId) {
      setError(authError || 'No student profile is linked to this account.');
      setIsLoading(false);
      return;
    }

    let isCurrent = true;
    setIsLoading(true);
    setError('');

    api.getStudentDashboardStats()
      .then((data) => {
        if (!isCurrent) return;
        const history = data.attendance_history || [];
        const total = data.total_sessions ?? history.length;
        const present = data.present_count ?? history.filter((r) => r.status === 'present').length;
        const excused =
          data.excused_count ??
          history.filter((r) => r.status === 'absent' && r.justification_status === 'approved').length;
        const absent =
          data.absent_count ??
          history.filter((r) => r.status === 'absent' && r.justification_status !== 'approved').length;
        const denom = total - excused;
        const rate =
          data.attendance_rate ??
          (total === 0 ? 0 : denom > 0 ? Math.round((present / denom) * 1000) / 10 : 100);

        setSummary({
          total_sessions: total,
          present_count: present,
          absent_count: absent,
          excused_count: excused,
          attendance_rate: total === 0 ? 0 : rate,
          class_name: data.student?.class || student?.class || '',
          course_stats: data.course_stats || [],
          recent_sessions: history.slice(0, 5),
        });
      })
      .catch((loadError: unknown) => {
        if (!isCurrent) return;
        setError(loadError instanceof Error ? loadError.message : 'Failed to load attendance statistics');
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [isAuthLoading, studentId, authError, student?.class]);

  const stats = [
    { label: 'Attendance rate', value: `${summary?.attendance_rate ?? 0}%`, icon: TrendingUp },
    { label: 'Sessions recorded', value: summary?.total_sessions ?? 0, icon: CalendarDays },
    { label: 'Present', value: summary?.present_count ?? 0, icon: CheckCircle2 },
    { label: 'Unexcused absent', value: summary?.absent_count ?? 0, icon: XCircle },
    { label: 'Excused', value: summary?.excused_count ?? 0, icon: ShieldCheck },
  ];

  return (
    <div className="space-y-8">
      <section className="border-b border-[#dbe4f1] pb-5 dark:border-[#28384e]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
              Student Academic Overview
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
              Dashboard
            </h1>
            <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
              Welcome back{student?.student_name ? `, ${student.student_name}` : user?.full_name ? `, ${user.full_name}` : ''}. Here is your attendance overview.
            </p>
          </div>
          {(summary?.class_name || student?.class) && (
            <span className="inline-flex items-center rounded border border-[#234c9e]/25 bg-[#ecf3ff] px-3 py-1 text-xs font-semibold text-[#234c9e] dark:border-[#28384e] dark:bg-[#234c9e]/30 dark:text-blue-300">
              Class: {summary?.class_name || student?.class}
            </span>
          )}
        </div>
      </section>

      {error && (
        <Notification type="error" message={error} />
      )}

      <section aria-label="Attendance statistics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {stats.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 dark:border-[#28384e] dark:bg-[#101a2b]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
                {label}
              </p>
              <div className="rounded bg-[#ecf3ff] p-1.5 text-[#234c9e] dark:bg-[#234c9e]/30 dark:text-blue-300">
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-serif text-3xl font-semibold tabular-nums text-[#1a1c1b] dark:text-white">
              {isLoading ? <span className="inline-block h-8 w-14 animate-pulse rounded bg-[#edf3ff] dark:bg-[#19273c]" /> : value}
            </p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 dark:border-[#28384e] dark:bg-[#101a2b]">
          <div className="flex items-center justify-between border-b border-[#dbe4f1] pb-3 dark:border-[#28384e]">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#234c9e] dark:text-blue-300" />
              <h2 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">Attendance by course</h2>
            </div>
            <span className="text-xs text-[#7e848a] dark:text-slate-400 tabular-nums">
              {summary?.course_stats.length ?? 0} course(s)
            </span>
          </div>

          {isLoading ? (
            <div className="mt-4 space-y-3">
              {[0, 1].map((item) => (
                <div key={item} className="h-12 animate-pulse rounded bg-[#edf3ff] dark:bg-[#19273c]" />
              ))}
            </div>
          ) : summary && summary.course_stats.length > 0 ? (
            <div className="mt-4 space-y-4">
              {summary.course_stats.map((course) => (
                <div key={course.course_name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#1a1c1b] dark:text-slate-200">
                      {course.course_name}
                    </span>
                    <span className="tabular-nums text-xs text-[#5a6065] dark:text-slate-400">
                      {course.present_count}/{course.total_sessions} present ({course.attendance_rate}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#edf3ff] dark:bg-[#19273c]">
                    <div
                      className="h-full rounded-full bg-[#234c9e] dark:bg-blue-400 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, course.attendance_rate))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-[#5a6065] dark:text-slate-400">
              No course sessions have been recorded for you yet.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 dark:border-[#28384e] dark:bg-[#101a2b]">
          <div className="flex items-center justify-between border-b border-[#dbe4f1] pb-3 dark:border-[#28384e]">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#234c9e] dark:text-blue-300" />
              <h2 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">Recent sessions</h2>
            </div>
            <Link
              href="/student/attendance"
              className="text-xs font-semibold text-[#234c9e] hover:underline dark:text-blue-300"
            >
              See all
            </Link>
          </div>

          {isLoading ? (
            <div className="mt-4 space-y-3">
              {[0, 1].map((item) => (
                <div key={item} className="h-12 animate-pulse rounded bg-[#edf3ff] dark:bg-[#19273c]" />
              ))}
            </div>
          ) : summary && summary.recent_sessions.length > 0 ? (
            <ul className="mt-3 divide-y divide-[#dbe4f1] dark:divide-[#28384e]">
              {summary.recent_sessions.map((session) => {
                const isExcused =
                  session.status === 'absent' && session.justification_status === 'approved';
                const badgeClass =
                  session.status === 'present'
                    ? 'border border-[#2f6b4f]/30 bg-[#f2f7f4] text-[#2f6b4f] dark:bg-emerald-950/40 dark:text-emerald-300'
                    : isExcused
                      ? 'border border-[#234c9e]/30 bg-[#ecf3ff] text-[#234c9e] dark:bg-sky-950/40 dark:text-sky-300'
                      : 'border border-[#9b2c2c]/30 bg-[#faf2f2] text-[#9b2c2c] dark:bg-rose-950/40 dark:text-rose-300';
                const badgeText =
                  session.status === 'present'
                    ? 'Present'
                    : isExcused
                      ? 'Excused'
                      : 'Absent';

                return (
                  <li
                    key={session.attendance_id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#1a1c1b] dark:text-white">
                        {session.course_name}
                      </p>
                      <p className="text-xs text-[#7e848a] dark:text-slate-400 tabular-nums">
                        {session.session_date}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
                      {badgeText}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-[#5a6065] dark:text-slate-400">
              No attendance records yet.
            </p>
          )}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Link href="/student/attendance" className="group rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 transition-colors hover:border-[#234c9e]/50 dark:border-[#28384e] dark:bg-[#101a2b] dark:hover:border-blue-400/40">
          <div className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5 text-[#234c9e] dark:text-blue-300" />
            <h2 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">Attendance history</h2>
          </div>
          <p className="mt-2 text-sm text-[#5a6065] dark:text-slate-400">Review your recorded sessions and attendance status.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.06em] text-[#234c9e] dark:text-blue-300">
            View history <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
        <Link href="/student/justifications" className="group rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 transition-colors hover:border-[#234c9e]/50 dark:border-[#28384e] dark:bg-[#101a2b] dark:hover:border-blue-400/40">
          <div className="flex items-center gap-3">
            <ClipboardList className="h-5 w-5 text-[#234c9e] dark:text-blue-300" />
            <h2 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">Justifications</h2>
          </div>
          <p className="mt-2 text-sm text-[#5a6065] dark:text-slate-400">Submit supporting documents for unexcused absences.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.06em] text-[#234c9e] dark:text-blue-300">
            Open justifications <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </section>
    </div>
  );
}
