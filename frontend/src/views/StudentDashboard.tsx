'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CalendarDays, CheckCircle2, ClipboardList, TrendingUp, XCircle } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface AttendanceSummary {
  total_sessions: number;
  present_count: number;
  absent_count: number;
  attendance_rate: number;
}

export default function StudentDashboard() {
  const { student } = useAuth();
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!student) {
      setIsLoading(false);
      return;
    }

    let isCurrent = true;
    api.getStudentAttendance(student.student_id)
      .then((data) => {
        if (!isCurrent) return;
        setSummary({
          total_sessions: data.total_sessions,
          present_count: data.present_count,
          absent_count: data.absent_count,
          attendance_rate: data.total_sessions
            ? Math.round((data.present_count / data.total_sessions) * 100)
            : 0,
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
  }, [student]);

  const stats = [
    { label: 'Attendance rate', value: `${summary?.attendance_rate ?? 0}%`, icon: TrendingUp },
    { label: 'Sessions recorded', value: summary?.total_sessions ?? 0, icon: CalendarDays },
    { label: 'Present', value: summary?.present_count ?? 0, icon: CheckCircle2 },
    { label: 'Absent', value: summary?.absent_count ?? 0, icon: XCircle },
  ];

  return (
    <div className="space-y-8">
      <section>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Dashboard</h1>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              Welcome back{student?.student_name ? `, ${student.student_name}` : ''}. Here is your attendance overview.
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Could not load attendance statistics: {error}
        </div>
      )}

      <section aria-label="Attendance statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Open your justification page and check its current availability.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 dark:text-brand-300">
            Open justifications <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </section>
    </div>
  );
}
