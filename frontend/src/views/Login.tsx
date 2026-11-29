'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { LogIn, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Notification from '../components/Notification';

export default function Login() {
  const router = useRouter();
  const { role, isLoading: isLoadingAuth, login } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoadingAuth && role) {
      if (role === 'admin') router.replace('/admin');
      else if (role === 'professor') router.replace('/professor');
      else if (role === 'student') router.replace('/student');
    }
  }, [role, isLoadingAuth, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const user = await login(formData.email, formData.password);
      if (user.role === 'admin') {
        router.push('/admin');
      } else if (user.role === 'professor') {
        router.push('/professor');
      } else if (user.role === 'student') {
        router.push('/student');
      } else {
        router.push('/');
      }
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#f9f9f7] text-[#1a1c1b] dark:bg-[#14171a] dark:text-slate-100">
      <header className="w-full border-b border-[#e2e2de] bg-white dark:border-[#2c3138] dark:bg-[#1b1f24]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-baseline gap-2.5">
            <span className="font-serif text-2xl font-semibold tracking-tight text-[#1f3a5f] dark:text-[#d5e3ff]">
              AttendifyAI
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
              Academic Portal
            </span>
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-[#5a6065] transition-colors hover:text-[#1f3a5f] dark:text-slate-400 dark:hover:text-white"
          >
            System Overview
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="rounded-md border border-[#e2e2de] bg-white p-8 shadow-[0_1px_2px_rgba(26,26,26,0.04)] dark:border-[#2c3138] dark:bg-[#1b1f24]">
            <div className="mb-6">
              <h1 className="font-serif text-2xl font-semibold tracking-tight text-[#1a1c1b] dark:text-white">
                Sign in to your account
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5a6065] dark:text-slate-400">
                Access your attendance records, lecture roll-calls, and justification requests.
              </p>
            </div>

            <form onSubmit={handleSubmit}>
              {error && (
                <>
                  <Notification type="error" message={error} />
                  <div
                    role="alert"
                    className="mb-5 rounded border border-[#9b2c2c]/35 bg-[#faf2f2] px-3.5 py-2.5 text-sm text-[#9b2c2c] dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
                  >
                    {error}
                  </div>
                </>
              )}

              <div className="mb-4">
                <label className="mb-1.5 block text-sm font-medium text-[#1a1c1b] dark:text-slate-300">
                  Institutional email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e848a]" />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="input-field pl-9"
                    placeholder="name@univ.ac.ma"
                    required
                  />
                </div>
              </div>

              <div className="mb-6">
                <label className="mb-1.5 block text-sm font-medium text-[#1a1c1b] dark:text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e848a]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="input-field pl-9 pr-10"
                    placeholder="Enter password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7e848a] hover:text-[#1a1c1b] dark:hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary flex w-full items-center justify-center gap-2"
              >
                {isLoading ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span>Sign in</span>
                  </>
                )}
              </button>

              <div className="mt-5 flex items-center justify-between border-t border-[#e2e2de] pt-4 text-xs text-[#5a6065] dark:border-[#2c3138] dark:text-slate-400">
                <span>Student, Faculty, or Registrar ID</span>
                <span className="font-medium text-[#43474e] dark:text-slate-300">Secured Portal</span>
              </div>
            </form>
          </div>
        </motion.div>
      </main>

      <footer className="w-full border-t border-[#e2e2de] bg-white dark:border-[#2c3138] dark:bg-[#1b1f24]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 py-4 text-xs text-[#5a6065] dark:text-slate-400 sm:flex-row">
          <span>AttendifyAI Academic Portal</span>
          <span>Institutional Roll-Call &amp; Facial Recognition System</span>
        </div>
      </footer>
    </div>
  );
}
