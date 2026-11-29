'use client';

import Link from 'next/link';
import { api } from '../services/api';
import { action, card, title, LoadError, useClassData } from './professorClassData';

export default function ProfessorClasses() {
  const { result, retry } = useClassData(api.getAttendanceClassOptions);
  return <section className="space-y-5">
    <header><h1 className={title}>My classes</h1>
      <p className="mt-2">Review your class rosters and track student attendance.</p></header>
    {result.state === 'loading' && <p role="status">Loading classes…</p>}
    {result.state === 'error' && <LoadError retry={retry} />}
    {result.state === 'ready' && (result.data.classes.length === 0
      ? <p className={card}>You have no classes assigned yet. Contact an administrator.</p>
      : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {result.data.classes.map(group => <Link key={group.id}
          href={'/professor/classes/' + encodeURIComponent(group.code)}
          className={card + ' block space-y-2 hover:border-[#234c9e] dark:hover:border-blue-400'}>
          <h2 className="font-serif text-xl font-bold">{group.name}</h2>
          <p>{group.code} · {group.student_count} {group.student_count === 1 ? 'student' : 'students'}</p>
          <span className={action}>View class</span>
        </Link>)}
      </div>)}
  </section>;
}
