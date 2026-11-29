'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, FileText, XCircle } from 'lucide-react';
import { api, StudentAbsence } from '../services/api';
import Notification from '../components/Notification';

type AbsenceFilter = 'all' | 'action' | 'pending' | 'reviewed';

const reasonLabels: Record<string, string> = {
  illness: 'Illness',
  family_emergency: 'Family emergency',
  transport: 'Transportation issue',
  other: 'Other',
};

const filters: Array<{ value: AbsenceFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'action', label: 'Needs justification' },
  { value: 'pending', label: 'Pending' },
  { value: 'reviewed', label: 'Reviewed' },
];

function formatDate(value: string) {
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getStatus(absence: StudentAbsence) {
  if (!absence.justification_id) {
    return {
      label: 'Needs justification',
      Icon: FileText,
      className: 'text-[#5a6065] dark:text-slate-300',
    };
  }
  if (absence.justification_status === 'approved') {
    return {
      label: 'Approved',
      Icon: CheckCircle2,
      className: 'text-[#2f6b4f] dark:text-emerald-300',
    };
  }
  if (absence.justification_status === 'rejected') {
    return {
      label: 'Rejected',
      Icon: XCircle,
      className: 'text-[#9b2c2c] dark:text-rose-300',
    };
  }
  return {
    label: 'Pending',
    Icon: Clock3,
    className: 'text-[#8a6d1d] dark:text-amber-300',
  };
}

function matchesFilter(absence: StudentAbsence, filter: AbsenceFilter) {
  if (filter === 'action') return !absence.justification_id;
  if (filter === 'pending') return absence.justification_status === 'pending';
  if (filter === 'reviewed') {
    return absence.justification_status === 'approved' || absence.justification_status === 'rejected';
  }
  return true;
}

export default function StudentJustifications() {
  const [absences, setAbsences] = useState<StudentAbsence[]>([]);
  const [filter, setFilter] = useState<AbsenceFilter>('all');
  const [selectedAttendanceId, setSelectedAttendanceId] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [explanation, setExplanation] = useState('');
  const [evidence, setEvidence] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const visibleAbsences = absences.filter((absence) => matchesFilter(absence, filter));
  const selectedAbsence = absences.find(
    (absence) => absence.attendance_id === selectedAttendanceId
  );

  const loadAbsences = async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await api.getMyJustifications();
      setAbsences(response.absences);
      setSelectedAttendanceId((current) =>
        response.absences.some((absence) => absence.attendance_id === current)
          ? current
          : response.absences[0]?.attendance_id ?? null
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load absences');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadAbsences();
  }, []);

  useEffect(() => {
    setSelectedAttendanceId((current) =>
      visibleAbsences.some((absence) => absence.attendance_id === current)
        ? current
        : visibleAbsences[0]?.attendance_id ?? null
    );
  }, [filter, absences]);

  useEffect(() => {
    setReason('');
    setExplanation('');
    setEvidence(null);
    formRef.current?.reset();
  }, [selectedAttendanceId]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedAbsence || selectedAbsence.justification_id) return;
    if (!reason || !explanation.trim()) {
      setError('Choose a reason and explain your request.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api.submitJustification({
        attendance_id: selectedAbsence.attendance_id,
        reason,
        explanation: explanation.trim(),
        evidence,
      });
      setSuccess('Your justification was submitted for admin review.');
      setReason('');
      setExplanation('');
      setEvidence(null);
      formRef.current?.reset();
      await loadAbsences();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to submit justification');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="border-b border-[#dbe4f1] pb-5 dark:border-[#28384e]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
          Absence Appeal
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
          Absence justifications
        </h1>
        <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
          Select an absence to submit a justification or see its review status.
        </p>
      </header>

      {error && (
        <Notification type="error" message={error} />
      )}
      {success && (
        <Notification type="success" message={success} />
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-[#dbe4f1] bg-white shadow-sm dark:border-[#28384e] dark:bg-[#101a2b]">
          <div className="border-b border-[#dbe4f1] bg-[#fafaf8] px-4 pt-4 dark:border-[#28384e] dark:bg-[#0c1423]">
            <h2 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">Your absences</h2>
            <div className="mt-3 flex gap-4 overflow-x-auto" role="tablist" aria-label="Filter absences">
              {filters.map((item) => {
                const count = absences.filter((absence) => matchesFilter(absence, item.value)).length;
                const isActive = filter === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setFilter(item.value)}
                    className={`shrink-0 border-b-2 px-1 pb-3 text-sm transition-colors ${
                      isActive
                        ? 'border-[#1d4698] font-semibold text-[#1d4698] dark:border-blue-400 dark:text-blue-300'
                        : 'border-transparent text-[#5a6065] hover:text-[#1a1c1b] dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label} <span className="ml-1 text-xs text-[#7e848a] tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <div className="flex min-h-48 items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#234c9e] border-t-transparent" />
            </div>
          ) : visibleAbsences.length === 0 ? (
            <div className="p-6 text-sm text-[#5a6065] dark:text-slate-400">
              {absences.length === 0
                ? 'You have no recorded absences.'
                : 'There are no absences in this category.'}
            </div>
          ) : (
            <div className="max-h-[34rem] divide-y divide-[#dbe4f1] overflow-y-auto dark:divide-[#28384e]">
              {visibleAbsences.map((absence) => {
                const status = getStatus(absence);
                const StatusIcon = status.Icon;
                const isSelected = absence.attendance_id === selectedAttendanceId;
                return (
                  <button
                    key={absence.attendance_id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedAttendanceId(absence.attendance_id)}
                    className={`w-full border-l-2 px-4 py-4 text-left transition-colors ${
                      isSelected
                        ? 'border-l-[#1d4698] bg-[#ecf3ff]/70 dark:border-l-blue-400 dark:bg-[#234c9e]/20'
                        : 'border-l-transparent hover:bg-[#fafaf8] dark:hover:bg-[#19273c]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-[#1a1c1b] dark:text-white">
                          {absence.course_name || 'Course not specified'}
                        </p>
                        <p className="mt-1 text-xs text-[#5a6065] dark:text-slate-400 tabular-nums">
                          {formatDate(absence.session_date)}
                          {absence.class_name ? ` · ${absence.class_name}` : ''}
                        </p>
                      </div>
                      <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold ${status.className}`}>
                        <StatusIcon className="h-3.5 w-3.5" />
                        {status.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#dbe4f1] bg-white shadow-sm dark:border-[#28384e] dark:bg-[#101a2b]">
          {isLoading ? (
            <div className="flex min-h-48 items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#234c9e] border-t-transparent" />
            </div>
          ) : !selectedAbsence ? (
            <div className="p-6 text-sm text-[#5a6065] dark:text-slate-400">
              Select an absence from the list to see details.
            </div>
          ) : (
            <>
              <div className="border-b border-[#dbe4f1] bg-[#fafaf8] p-4 dark:border-[#28384e] dark:bg-[#0c1423]">
                <p className="text-xs text-[#5a6065] dark:text-slate-400 tabular-nums">
                  {formatDate(selectedAbsence.session_date)}
                  {selectedAbsence.class_name ? ` · ${selectedAbsence.class_name}` : ''}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-lg font-semibold text-[#1a1c1b] dark:text-white">
                    {selectedAbsence.course_name || 'Course not specified'}
                  </h2>
                  <span className="text-xs font-medium capitalize text-[#5a6065] dark:text-slate-300">
                    Attendance: {selectedAbsence.attendance_status}
                  </span>
                </div>
              </div>

              <div className="space-y-4 p-5">
                {selectedAbsence.justification_id ? (
                  <>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      {selectedAbsence.justification_status === 'pending' ? (
                        <Clock3 className="h-4 w-4 text-[#8a6d1d]" />
                      ) : selectedAbsence.justification_status === 'approved' ? (
                        <CheckCircle2 className="h-4 w-4 text-[#2f6b4f]" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[#9b2c2c]" />
                      )}
                      <span className="capitalize">
                        {selectedAbsence.justification_status === 'pending'
                          ? 'Waiting for admin review'
                          : selectedAbsence.justification_status}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-400">Reason</p>
                      <p className="mt-1 text-sm text-[#1a1c1b] dark:text-slate-200">
                        {reasonLabels[selectedAbsence.reason ?? ''] || selectedAbsence.reason}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-400">Your explanation</p>
                      <p className="mt-1 whitespace-pre-wrap rounded border border-[#dbe4f1] bg-[#fafaf8] p-3 text-sm text-[#1a1c1b] dark:border-[#28384e] dark:bg-[#080d17] dark:text-slate-200">
                        {selectedAbsence.explanation}
                      </p>
                    </div>
                    {selectedAbsence.evidence_filename && (
                      <a
                        href={`/api/justifications/${selectedAbsence.justification_id}/evidence`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex text-xs font-semibold text-[#234c9e] underline dark:text-blue-300"
                      >
                        View supporting document
                      </a>
                    )}
                    {selectedAbsence.admin_response && (
                      <div className="border-t border-[#dbe4f1] pt-4 dark:border-[#28384e]">
                        <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-400">Admin response</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-[#1a1c1b] dark:text-slate-200">
                          {selectedAbsence.admin_response}
                        </p>
                      </div>
                    )}
                    {selectedAbsence.justification_status === 'approved' && (
                      <p className="border-t border-[#dbe4f1] pt-4 text-xs text-[#7e848a] dark:border-[#28384e] dark:text-slate-400">
                        Approval does not change the recorded attendance status.
                      </p>
                    )}
                  </>
                ) : (
                  <form ref={formRef} onSubmit={submit} className="space-y-4">
                    <h3 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">Submit a justification</h3>
                    <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                      Reason
                      <select
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        className="mt-1.5 w-full rounded border border-[#dbe4f1] bg-white px-3 py-2 text-sm font-normal text-[#1a1c1b] focus:border-[#234c9e] focus:outline-none dark:border-[#28384e] dark:bg-[#080d17] dark:text-white"
                        required
                      >
                        <option value="">Choose a reason</option>
                        {Object.entries(reasonLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                      Explanation
                      <textarea
                        value={explanation}
                        onChange={(event) => setExplanation(event.target.value)}
                        maxLength={2000}
                        rows={4}
                        required
                        className="mt-1.5 w-full rounded border border-[#dbe4f1] bg-white px-3 py-2 text-sm font-normal text-[#1a1c1b] focus:border-[#234c9e] focus:outline-none dark:border-[#28384e] dark:bg-[#080d17] dark:text-white"
                        placeholder="Explain why you were absent."
                      />
                    </label>
                    <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                      Supporting document (optional, PDF/JPG/PNG, max 5 MB)
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          if (file && file.size > 5 * 1024 * 1024) {
                            setError('The supporting document cannot exceed 5 MB.');
                            setEvidence(null);
                            event.target.value = '';
                            return;
                          }
                          setError('');
                          setEvidence(file);
                        }}
                        className="mt-1.5 block w-full text-xs font-normal"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="rounded bg-[#234c9e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#152740] disabled:opacity-60 transition-colors"
                    >
                      {isSubmitting ? 'Submitting...' : 'Submit justification'}
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
