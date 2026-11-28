'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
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
      <section>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Dashboard</h1>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              Welcome back{student?.student_name ? `, ${student.student_name}` : user?.full_name ? `, ${user.full_name}` : ''}. Here is your attendance overview.
            </p>
          </div>
          {(summary?.class_name || student?.class) && (
            <span className="inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-300">
              Class: {summary?.class_name || student?.class}
            </span>
          )}
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Could not load attendance statistics: {error}
        </div>
      )}

      <section aria-label="Attendance statistics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {stats.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
              <Icon className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            </div>
            <p className="mt-3 text-3xl font-semibold tabular-nums">
              {isLoading ? <span className="inline-block h-8 w-14 animate-pulse rounded bg-slate-200 dark:bg-slate-700" /> : value}
            </p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              <h2 className="font-semibold">Attendance by course</h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {summary?.course_stats.length ?? 0} course(s)
            </span>
          </div>

          {isLoading ? (
            <div className="mt-4 space-y-3">
              {[0, 1].map((item) => (
                <div key={item} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : summary && summary.course_stats.length > 0 ? (
            <div className="mt-4 space-y-4">
              {summary.course_stats.map((course) => (
                <div key={course.course_name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {course.course_name}
                    </span>
                    <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {course.present_count}/{course.total_sessions} present ({course.attendance_rate}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, course.attendance_rate))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No course sessions have been recorded for you yet.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              <h2 className="font-semibold">Recent sessions</h2>
            </div>
            <Link
              href="/student/attendance"
              className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
            >
              See all
            </Link>
          </div>

          {isLoading ? (
            <div className="mt-4 space-y-3">
              {[0, 1].map((item) => (
                <div key={item} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : summary && summary.recent_sessions.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {summary.recent_sessions.map((session) => {
                const isExcused =
                  session.status === 'absent' && session.justification_status === 'approved';
                const badgeClass =
                  session.status === 'present'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : isExcused
                      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                      : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300';
                const badgeText =
                  session.status === 'present'
                    ? 'Present'
                    : isExcused
                      ? 'Excused'
                      : 'Absent';

                return (
                  <li
                    key={session.attendance_id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-white">
                        {session.course_name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {session.session_date}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}>
                      {badgeText}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No attendance records yet.
            </p>
          )}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Link href="/student/attendance" className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700">
          <div className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            <h2 className="font-semibold">Attendance history</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Review your recorded sessions and attendance status.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 dark:text-brand-300">
            View history <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
        <Link href="/student/justifications" className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700">
          <div className="flex items-center gap-3">
            <ClipboardList className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            <h2 className="font-semibold">Justifications</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Submit supporting documents for unexcused absences.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 dark:text-brand-300">
            Open justifications <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </section>
    </div>
  );
}
