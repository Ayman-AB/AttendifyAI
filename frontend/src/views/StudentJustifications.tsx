'use client';

import { AlertCircle, ClipboardList } from 'lucide-react';

export default function StudentJustifications() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Justifications</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Review your submitted absence justifications and their status.
        </p>
      </header>

      <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          Justification records and submissions are not available yet because the backend does not currently provide a justification service.
        </p>
      </div>

      <section className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
          <ClipboardList className="h-6 w-6 text-slate-500" />
        </div>
        <h2 className="mt-4 font-medium">No justification history available</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
          This page is ready for justification history, but submitting, reviewing, and tracking requests requires backend and database support.
        </p>
      </section>
    </div>
  );
}
