'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { api, type AttendanceClassOption, type Student } from '../services/api';
import { action, card, title, LoadError, useClassData } from './professorClassData';

const back = <Link className={action} href="/professor/classes">My classes</Link>;
const cell = 'px-4 py-3 text-left';
type Absence = { student_id: number; total_absences: number; last_absence_date: string; last_course: string };

function History({ student, close }: { student: Student; close: () => void }) {
  const load = useCallback(() => api.getStudentAttendance(student.student_id), [student.student_id]);
  const { result, retry } = useClassData(load);
  return <div className={card + ' space-y-3'}>
    <div className="flex items-start justify-between gap-3">
      <div><h3 className="font-serif text-lg font-bold">{student.name}</h3><p>{student.email}</p></div>
      <button className={action} onClick={close}>Close</button>
    </div>
    {result.state === 'loading' && <p role="status">Loading attendance history…</p>}
    {result.state === 'error' && <LoadError retry={retry} />}
    {result.state === 'ready' && <HistoryRecords data={result.data} />}
  </div>;
}

function HistoryRecords({ data }: { data: Awaited<ReturnType<typeof api.getStudentAttendance>> }) {
  const absences = data.attendance_history.filter(record => record.status === 'absent');
  return <>
    <p>Attendance rate: {data.attendance_rate == null ? '—' : data.attendance_rate + '%'} · Present: {data.present_count} · Absent: {data.absent_count} · Excused: {data.excused_count ?? '—'}</p>
    {absences.length === 0 ? <p>No absences recorded.</p> :
      <table className="w-full text-left text-sm">
        <thead><tr>{['Date', 'Course', 'Status'].map(label => <th className={cell} key={label}>{label}</th>)}</tr></thead>
        <tbody>{absences.map(record => <tr key={record.attendance_id}>
          <td className={cell}>{record.session_date}</td><td className={cell}>{record.course_name}</td>
          <td className={cell}>{record.justification_status === 'approved' ? 'Excused' : 'Absent'}</td>
        </tr>)}</tbody>
      </table>}
  </>;
}

async function loadClass(code: string) {
  const options = await api.getAttendanceClassOptions();
  const group = options.classes.find(item => item.code === code);
  if (!group) return null;
  const [roster, summary, history] = await Promise.all([
    api.getStudentsByClass(encodeURIComponent(code)), api.getAbsentsSummary(code), api.getAttendanceSessions(),
  ]);
  const sessions = history.sessions.filter(session => session.class === code);
  const rates: number[] = sessions.map(session => session.attendance_rate);
  const average = rates.length && rates.every(Number.isFinite)
    ? Math.round(10 * rates.reduce((sum, rate) => sum + rate, 0) / rates.length) / 10 : null;
  const byStudent = new Map<number, Absence>(summary.absents.map(row => [row.student_id, row]));
  const students = roster.students.map(student => ({ student, absence: byStudent.get(student.student_id) }));
  return { group, students, sessions: sessions.length, average };
}

type ClassData = NonNullable<Awaited<ReturnType<typeof loadClass>>>;

function Roster({ students }: { students: ClassData['students'] }) {
  const [search, setSearch] = useState('');
  const [descending, setDescending] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => {
    document.getElementById('absence-toggle-' + open)?.focus();
    setOpen(null);
  }, [open]);
  useEffect(() => {
    if (open === null) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open, close]);
  const query = search.trim().toLowerCase();
  const visible = students.filter(({ student }) =>
    [student.name, student.email].some(value => value?.toLowerCase().includes(query))
  ).sort((a, b) => {
    const diff = (b.absence?.total_absences ?? 0) - (a.absence?.total_absences ?? 0);
    return (descending ? diff : -diff) || a.student.name.localeCompare(b.student.name);
  });

  return <section className={card + ' space-y-4'}>
    <h2 className="font-serif text-xl font-bold">Students</h2>
    <label className="block text-sm">Search by name or email
      <input type="search" value={search} onChange={event => { setSearch(event.target.value); setOpen(null); }}
        className="mt-1 block w-full rounded border border-[#dbe4f1] bg-white px-3 py-2 dark:border-[#28384e] dark:bg-[#080d17] sm:max-w-md" />
    </label>
    {visible.length === 0 ? <p>{students.length ? 'No matching students.' : 'No students in this class yet.'}</p> :
      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead><tr><th className={cell}>Name</th><th className={cell}>Email</th>
            <th className={cell} aria-sort={descending ? 'descending' : 'ascending'}>
              <button className={action} onClick={() => setDescending(!descending)}>Unjustified absences</button>
            </th><th className={cell}>Last absence</th><th className={cell}>Actions</th></tr></thead>
          <tbody>{visible.map(({ student, absence }) => <Fragment key={student.student_id}>
            <tr className="border-t border-[#dbe4f1] dark:border-[#28384e]">
              <td className={cell}>{student.name}</td><td className={cell}>{student.email}</td>
              <td className={cell}>{absence?.total_absences ?? 0}</td>
              <td className={cell}>{absence ? [absence.last_absence_date, absence.last_course].filter(Boolean).join(' · ') : '—'}</td>
              <td className={cell}><button id={'absence-toggle-' + student.student_id} className={action}
                aria-expanded={open === student.student_id} onClick={() => setOpen(open === student.student_id ? null : student.student_id)}>View absences</button></td>
            </tr>
            {open === student.student_id && <tr><td colSpan={5}><History student={student} close={close} /></td></tr>}
          </Fragment>)}</tbody>
        </table>
      </div>}
  </section>;
}

function Header({ group }: { group: AttendanceClassOption }) {
  return <header className="space-y-2">
    <nav aria-label="Breadcrumb">{back} / {group.name}</nav>
    <h1 className={title}>{group.name}</h1>
    <p>{group.code}</p>
    <Link className="inline-block rounded bg-[#234c9e] px-4 py-2 text-sm font-semibold text-white" href="/professor/verify">Take attendance</Link>
  </header>;
}

export default function ProfessorClassDetail({ code }: { code: string }) {
  const load = useCallback(() => loadClass(code), [code]);
  const { result, retry } = useClassData(load);
  if (result.state === 'loading') return <p role="status">Loading class…</p>;
  if (result.state === 'error' && !result.forbidden) return <LoadError retry={retry} />;
  if (result.state === 'error' || !result.data) return <section className="space-y-3">
    <h1 className={title}>Class not found or not assigned to you</h1>{back}
  </section>;
  const { group, students, sessions, average } = result.data;
  const stats = [
    ['Students', students.length], ['Sessions held', sessions],
    ['Average attendance rate', average === null ? null : average + '%'],
    ['Students with unjustified absences', students.filter(row => (row.absence?.total_absences ?? 0) > 0).length],
  ];
  return <div className="min-w-0 space-y-6">
    <Header group={group} />
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map(([label, value]) => value !== null && <div key={label} className={card}>
        <dt className="text-sm">{label}</dt><dd className="mt-1 font-serif text-3xl font-bold">{value}</dd>
      </div>)}
    </dl>
    <Roster students={students} />
  </div>;
}
