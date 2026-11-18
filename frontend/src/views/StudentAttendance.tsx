'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, XCircle } from 'lucide-react';
import { api, StudentAttendanceRecord } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function StudentAttendance() {
  const { student } = useAuth();
  const [records, setRecords] = useState<StudentAttendanceRecord[]>([]);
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
        if (isCurrent) setRecords(data.attendance_history);
      })
      .catch((loadError: unknown) => {
        if (isCurrent) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load attendance history');
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [student]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Attendance history</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Your recorded attendance by session.
        </p>
      </header>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {isLoading ? (
          <div className="flex min-h-56 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
          </div>
        ) : records.length === 0 && !error ? (
          <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center">
            <CalendarDays className="h-8 w-8 text-slate-400" />
            <h2 className="mt-3 font-medium">No attendance records yet</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Your sessions will appear here after attendance has been recorded.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Date</th>
                  <th scope="col" className="px-5 py-3 font-medium">Course</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const isPresent = record.status === 'present';
                  const StatusIcon = isPresent ? CheckCircle2 : XCircle;
                  return (
                    <tr key={record.attendance_id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                      <td className="whitespace-nowrap px-5 py-4">
                        {new Date(record.session_date).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4">{record.course_name || 'Course not specified'}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                          isPresent
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                        }`}>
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
