'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, FileText, XCircle } from 'lucide-react';
import { api, StudentAbsence } from '../services/api';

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
      className: 'text-slate-600 dark:text-slate-300',
    };
  }
  if (absence.justification_status === 'approved') {
    return {
      label: 'Approved',
      Icon: CheckCircle2,
      className: 'text-emerald-700 dark:text-emerald-300',
    };
  }
  if (absence.justification_status === 'rejected') {
    return {
      label: 'Rejected',
      Icon: XCircle,
      className: 'text-red-700 dark:text-red-300',
    };
  }
  return {
    label: 'Pending',
    Icon: Clock3,
    className: 'text-amber-700 dark:text-amber-300',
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
      <header>
        <h1 className="text-2xl font-semibold">Absence justifications</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Select an absence to submit a justification or see its review status.
        </p>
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

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 pt-4 dark:border-slate-800">
            <h2 className="font-semibold">Your absences</h2>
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
                    className={`shrink-0 border-b-2 px-1 pb-3 text-sm ${
                      isActive
                        ? 'border-brand-600 font-medium text-brand-700 dark:text-brand-300'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label} <span className="ml-1 text-xs text-slate-400">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <div className="flex min-h-48 items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
            </div>
          ) : visibleAbsences.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
              {absences.length === 0
                ? 'You have no recorded absences.'
                : 'There are no absences in this category.'}
            </div>
          ) : (
            <div className="max-h-[34rem] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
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
                    className={`w-full px-4 py-4 text-left ${
                      isSelected
                        ? 'bg-slate-50 dark:bg-slate-800/70'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">
                          {absence.course_name || 'Course not specified'}
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {formatDate(absence.session_date)}
                          {absence.class_name ? ` · ${absence.class_name}` : ''}
                        </p>
                      </div>
                      <span className={`inline-flex shrink-0 items-center gap-1.5 text-sm ${status.className}`}>
                        <StatusIcon className="h-4 w-4" />
                        {status.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {isLoading ? (
            <div className="flex min-h-48 items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
            </div>
          ) : !selectedAbsence ? (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Select an absence from the list to see details.
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 p-4 dark:border-slate-800">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {formatDate(selectedAbsence.session_date)}
                  {selectedAbsence.class_name ? ` · ${selectedAbsence.class_name}` : ''}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">
                    {selectedAbsence.course_name || 'Course not specified'}
                  </h2>
                  <span className="text-sm capitalize text-slate-600 dark:text-slate-300">
                    Attendance: {selectedAbsence.attendance_status}
                  </span>
                </div>
              </div>

              <div className="space-y-4 p-4">
                {selectedAbsence.justification_id ? (
                  <>
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {selectedAbsence.justification_status === 'pending' ? (
                        <Clock3 className="h-4 w-4 text-amber-600" />
                      ) : selectedAbsence.justification_status === 'approved' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600" />
                      )}
                      <span className="capitalize">
                        {selectedAbsence.justification_status === 'pending'
                          ? 'Waiting for admin review'
                          : selectedAbsence.justification_status}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-medium">Reason</p>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {reasonLabels[selectedAbsence.reason ?? ''] || selectedAbsence.reason}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Your explanation</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                        {selectedAbsence.explanation}
                      </p>
                    </div>
                    {selectedAbsence.evidence_filename && (
                      <a
                        href={`/api/justifications/${selectedAbsence.justification_id}/evidence`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex text-sm text-brand-700 underline dark:text-brand-300"
                      >
                        View supporting document
                      </a>
                    )}
                    {selectedAbsence.admin_response && (
                      <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                        <p className="text-sm font-medium">Admin response</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                          {selectedAbsence.admin_response}
                        </p>
                      </div>
                    )}
                    {selectedAbsence.justification_status === 'approved' && (
                      <p className="border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        Approval does not change the recorded attendance status.
                      </p>
                    )}
                  </>
                ) : (
                  <form ref={formRef} onSubmit={submit} className="space-y-4">
                    <h3 className="font-medium">Submit a justification</h3>
                    <label className="block text-sm font-medium">
                      Reason
                      <select
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                        required
                      >
                        <option value="">Choose a reason</option>
                        {Object.entries(reasonLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium">
                      Explanation
                      <textarea
                        value={explanation}
                        onChange={(event) => setExplanation(event.target.value)}
                        maxLength={2000}
                        rows={4}
                        required
                        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                        placeholder="Explain why you were absent."
                      />
                    </label>
                    <label className="block text-sm font-medium">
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
                        className="mt-1.5 block w-full text-sm"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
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
