'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, FileText, XCircle } from 'lucide-react';
import { AdminJustification, api } from '../services/api';
import Notification from '../components/Notification';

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
      <header className="border-b border-[#dbe4f1] pb-5 dark:border-[#28384e]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
          Administrative Review
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
            Absence justifications
          </h1>
          {!isLoading && (
            <span className="inline-flex items-center gap-1.5 rounded border border-[#8a6d1d]/30 bg-[#faf6ed] px-2.5 py-1 text-xs font-semibold text-[#8a6d1d] tabular-nums dark:border-amber-700/40 dark:bg-amber-950/50 dark:text-amber-300">
              {pendingCount} pending {pendingCount === 1 ? 'request' : 'requests'}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
          Review student requests. Any admin can approve or reject a pending request.
        </p>
      </header>

      {error && (
        <Notification type="error" message={error} />
      )}
      {success && (
        <Notification type="success" message={success} />
      )}

      {isLoading ? (
        <div className="flex min-h-56 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#234c9e] border-t-transparent" />
        </div>
      ) : justifications.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-8 text-center dark:border-[#28384e] dark:bg-[#101a2b]">
          <Clock3 className="h-8 w-8 text-[#7e848a]" />
          <h2 className="mt-3 font-serif text-lg font-semibold text-[#1a1c1b] dark:text-white">
            No justification requests
          </h2>
          <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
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
              ? 'border border-[#2f6b4f]/30 bg-[#f2f7f4] text-[#2f6b4f] dark:border-emerald-700/40 dark:bg-emerald-950/60 dark:text-emerald-300'
              : item.justification_status === 'rejected'
                ? 'border border-[#9b2c2c]/30 bg-[#faf2f2] text-[#9b2c2c] dark:border-rose-700/40 dark:bg-rose-950/60 dark:text-rose-300'
                : 'border border-[#8a6d1d]/30 bg-[#faf6ed] text-[#8a6d1d] dark:border-amber-700/40 dark:bg-amber-950/60 dark:text-amber-300';
            return (
              <article
                key={item.justification_id}
                className="rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-6 dark:border-[#28384e] dark:bg-[#101a2b]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-[#1a1c1b] dark:text-white">
                      {item.student_name}
                    </h2>
                    <p className="mt-1 text-xs text-[#5a6065] dark:text-slate-400">
                      {item.student_email || 'No email'}
                      {item.student_class ? ` · ${item.student_class}` : ''}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold capitalize ${statusClass}`}>
                    <StatusIcon className="h-3.5 w-3.5" />
                    {item.justification_status}
                  </span>
                </div>

                <div className="mt-4 grid gap-2 border-y border-[#dbe4f1] py-3 text-xs text-[#5a6065] sm:grid-cols-2 dark:border-[#28384e] dark:text-slate-300">
                  <p><span className="font-semibold text-[#1a1c1b] dark:text-white">Course:</span> {item.course_name || 'Not specified'}</p>
                  <p><span className="font-semibold text-[#1a1c1b] dark:text-white">Class:</span> {item.class_name || 'Not specified'}</p>
                  <p className="tabular-nums"><span className="font-semibold text-[#1a1c1b] dark:text-white">Absence date:</span> {new Date(item.session_date).toLocaleDateString('en-GB')}</p>
                  <p className="tabular-nums"><span className="font-semibold text-[#1a1c1b] dark:text-white">Submitted:</span> {item.submitted_at ? new Date(item.submitted_at).toLocaleString('en-GB') : 'Unknown'}</p>
                </div>

                <div className="mt-4 rounded border border-[#dbe4f1] bg-[#fafaf8] p-4 dark:border-[#28384e] dark:bg-[#080d17]">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
                    {reasonLabel(item.reason)}
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#1a1c1b] dark:text-slate-200">
                    {item.explanation}
                  </p>
                </div>

                {item.evidence_filename && (
                  <a
                    href={`/api/justifications/${item.justification_id}/evidence`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-[#234c9e] hover:underline dark:text-blue-300"
                  >
                    <FileText className="h-4 w-4" />
                    Download {item.evidence_filename}
                  </a>
                )}

                {item.admin_response && (
                  <p className="mt-3 rounded border border-[#dbe4f1] bg-[#fafaf8] px-3 py-2 text-xs text-[#5a6065] dark:border-[#28384e] dark:bg-[#080d17] dark:text-slate-300">
                    <span className="font-semibold text-[#1a1c1b] dark:text-white">Admin response:</span> {item.admin_response}
                  </p>
                )}

                {pending && (
                  <div className="mt-4 space-y-3 border-t border-[#dbe4f1] pt-4 dark:border-[#28384e]">
                    <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                      Response to student {item.justification_status === 'pending' ? '(required if rejecting)' : ''}
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={responses[item.justification_id] || ''}
                        onChange={(event) => setResponses((current) => ({
                          ...current,
                          [item.justification_id]: event.target.value,
                        }))}
                        className="resize-y rounded border border-[#dbe4f1] bg-white px-3 py-2 text-sm font-normal text-[#1a1c1b] focus:border-[#234c9e] focus:outline-none dark:border-[#28384e] dark:bg-[#080d17] dark:text-white"
                        placeholder="Optional for approval; explain a rejection."
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={reviewingId !== null}
                        onClick={() => void review(item, 'approved')}
                        className="rounded bg-[#2f6b4f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#24543e] disabled:opacity-60 transition-colors"
                      >
                        {reviewingId === item.justification_id ? 'Saving...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId !== null}
                        onClick={() => void review(item, 'rejected')}
                        className="rounded border border-[#9b2c2c]/40 bg-[#faf2f2] px-4 py-2 text-xs font-semibold text-[#9b2c2c] hover:bg-[#f4e4e4] disabled:opacity-60 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300 transition-colors"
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
