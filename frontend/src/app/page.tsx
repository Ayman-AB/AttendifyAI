'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import LandingPage from '../views/LandingPage';

export default function HomePage() {
  const router = useRouter();
  const { role, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (role === 'admin') {
        router.replace('/admin');
      } else if (role === 'professor') {
        router.replace('/professor');
      } else if (role === 'student') {
        router.replace('/student');
      }
    }
  }, [role, isLoading, router]);

  if (isLoading || role === 'admin' || role === 'professor' || role === 'student') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
      </div>
    );
  }

  return <LandingPage />;
}
