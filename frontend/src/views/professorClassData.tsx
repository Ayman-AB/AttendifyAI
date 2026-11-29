'use client';

import { useEffect, useState } from 'react';

export const card = 'rounded-md border border-[#dbe4f1] bg-white p-5 dark:border-[#28384e] dark:bg-[#101a2b]';
export const action = 'text-sm font-semibold text-[#234c9e] underline underline-offset-4 dark:text-blue-300';
export const title = 'font-serif text-3xl font-bold text-[#1a1c1b] dark:text-white';

type Result<T> = { state: 'loading' } | { state: 'ready'; data: T } | { state: 'error'; forbidden: boolean };

export function useClassData<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<Result<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    load().then(data => {
      if (active) setResult({ state: 'ready', data });
    }).catch(error => {
      if (active) setResult({ state: 'error', forbidden: error?.status === 403 });
    });
    return () => { active = false; };
  }, [load, attempt]);
  function retry() {
    setResult({ state: 'loading' });
    setAttempt(n => n + 1);
  }
  return { result, retry };
}

export function LoadError({ retry }: { retry: () => void }) {
  return <p role="alert">Could not load these details. <button className={action} onClick={retry}>Retry</button></p>;
}
