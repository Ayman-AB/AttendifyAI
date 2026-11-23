'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, FileText, XCircle } from 'lucide-react';
import { AdminJustification, api } from '../services/api';

function reasonLabel(reason: string) {
  const labels: Record<string, string> = {
    illness: 'Illness',
    family_emergency: 'Family emergency',
    transport: 'Transportation issue',
    other: 'Other',
  };
  return labels[reason] || reason;
}

export default function AdminJustifications() {
  const [justifications, setJustifications] = useState<AdminJustification[]>([]);
  const [responses, setResponses] = useState<Record<number, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadJustifications = async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await api.getAdminJustifications();
      setJustifications(response.justifications);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load justifications');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadJustifications();
  }, []);

  const review = async (item: AdminJustification, status: 'approved' | 'rejected') => {
    const adminResponse = (responses[item.justification_id] || '').trim();
    if (status === 'rejected' && !adminResponse) {
      setError('Add a response before rejecting a justification.');
      return;
    }

    setReviewingId(item.justification_id);
    setError('');
    setSuccess('');
    try {
      await api.reviewJustification(item.justification_id, status, adminResponse);
      setSuccess(`Justification ${status}.`);
      await loadJustifications();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Failed to review justification');
    } finally {
      setReviewingId(null);
    }
  };

  const pendingCount = justifications.filter((item) => item.justification_status === 'pending').length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Absence justifications</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Review student requests. Any admin can approve or reject a pending request.
        </p>
        {!isLoading && (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {pendingCount} pending {pendingCount === 1 ? 'request' : 'requests'}
          </p>
        )}
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          {success}
        </div>
      )}

      {isLoading ? (
        <div className="flex min-h-56 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
        </div>
      ) : justifications.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <Clock3 className="h-8 w-8 text-slate-400" />
          <h2 className="mt-3 font-medium">No justification requests</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Student submissions will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {justifications.map((item) => {
            const pending = item.justification_status === 'pending';
            const StatusIcon = item.justification_status === 'approved'
              ? CheckCircle2
              : item.justification_status === 'rejected'
                ? XCircle
                : Clock3;
            const statusClass = item.justification_status === 'approved'
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
              : item.justification_status === 'rejected'
                ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300';
            return (
              <article key={item.justification_id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{item.student_name}</h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {item.student_email || 'No email'}
                      {item.student_class ? ` · ${item.student_class}` : ''}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusClass}`}>
                    <StatusIcon className="h-3.5 w-3.5" />
                    {item.justification_status}
                  </span>
                </div>

                <div className="mt-4 grid gap-1 text-sm sm:grid-cols-2">
                  <p><span className="font-medium">Course:</span> {item.course_name || 'Not specified'}</p>
                  <p><span className="font-medium">Class:</span> {item.class_name || 'Not specified'}</p>
                  <p><span className="font-medium">Absence date:</span> {new Date(item.session_date).toLocaleDateString()}</p>
                  <p><span className="font-medium">Submitted:</span> {item.submitted_at ? new Date(item.submitted_at).toLocaleString() : 'Unknown'}</p>
                </div>

                <div className="mt-4 rounded-lg bg-slate-50 p-4 dark:bg-slate-800">
                  <p className="text-sm font-medium">{reasonLabel(item.reason)}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                    {item.explanation}
                  </p>
                </div>

                {item.evidence_filename && (
                  <a
                    href={`/api/justifications/${item.justification_id}/evidence`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-2 text-sm text-brand-700 hover:underline dark:text-brand-300"
                  >
                    <FileText className="h-4 w-4" />
                    Download {item.evidence_filename}
                  </a>
                )}

                {item.admin_response && (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-medium">Admin response:</span> {item.admin_response}
                  </p>
                )}

                {pending && (
                  <div className="mt-4 space-y-3">
                    <label className="grid gap-1.5 text-sm font-medium">
                      Response to student {item.justification_status === 'pending' ? '(required if rejecting)' : ''}
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={responses[item.justification_id] || ''}
                        onChange={(event) => setResponses((current) => ({
                          ...current,
                          [item.justification_id]: event.target.value,
                        }))}
                        className="resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal dark:border-slate-700 dark:bg-slate-950"
                        placeholder="Optional for approval; explain a rejection."
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={reviewingId !== null}
                        onClick={() => void review(item, 'approved')}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {reviewingId === item.justification_id ? 'Saving...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId !== null}
                        onClick={() => void review(item, 'rejected')}
                        className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
