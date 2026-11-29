'use client';

import { useEffect } from 'react';
import Link from 'next/link'; 
import { usePathname, useRouter } from 'next/navigation';
import { CalendarDays, ClipboardList, LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import Notification from './Notification';

const navItems = [
  { path: '/student', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/student/attendance', label: 'Attendance history', icon: CalendarDays },
  { path: '/student/justifications', label: 'Justifications', icon: ClipboardList },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { student, role, error, isLoading, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && role !== 'student') {
      router.replace('/login');
    }
  }, [role, isLoading, router]);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const activeNav = navItems.find((item) => item.path === pathname);

  if (isLoading || role !== 'student') {
    return (
      <div className="min-h-screen bg-[#f9f9f7] dark:bg-[#14171a] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#1f3a5f]"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9f9f7] text-[#1a1c1b] dark:bg-[#14171a] dark:text-slate-100">
      {/* Desktop Persistent Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col justify-between border-r border-[#e2e3e1] bg-[#f9f9f7] dark:border-[#2c3138] dark:bg-[#181b1f] md:flex">
        <div>
          <div className="flex h-16 items-center border-b border-[#e2e3e1] px-5 dark:border-[#2c3138]">
            <Link href="/student" className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded bg-[#1f3a5f] text-white font-serif font-bold text-sm">
                A
              </div>
              <div>
                <p className="font-serif text-base font-bold leading-none text-[#1a1c1b] dark:text-white">
                  AttendifyAI
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
                  Student Record
                </p>
              </div>
            </Link>
          </div>

          <nav aria-label="Student navigation" className="px-3 py-5">
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-500">
              Academic Portal
            </p>
            <div className="space-y-1">
              {navItems.map(({ path, label, icon: Icon }) => {
                const isActive = pathname === path;
                return (
                  <Link
                    key={path}
                    href={path}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center gap-3 px-3 py-2 text-sm rounded transition-colors border-l-2 ${
                      isActive
                        ? 'border-[#032448] bg-[#efefec] text-[#032448] font-semibold dark:border-blue-400 dark:bg-[#232830] dark:text-white'
                        : 'border-transparent text-[#5a6065] hover:bg-[#efefec]/70 hover:text-[#1a1c1b] font-medium dark:text-slate-400 dark:hover:bg-[#232830]/60 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>

        <div className="border-t border-[#e2e3e1] p-4 dark:border-[#2c3138]">
          {student && (
            <div className="mb-3 rounded border border-[#e2e2de] bg-white p-3 dark:border-[#2c3138] dark:bg-[#1b1f24]">
              <p className="truncate text-xs font-semibold text-[#1a1c1b] dark:text-white">
                {student.student_name}
              </p>
              {student.class && (
                <p className="mt-0.5 truncate text-[11px] text-[#5a6065] dark:text-slate-400">
                  {student.class}
                </p>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded border border-[#e2e2de] bg-white px-3 py-2 text-xs font-medium text-[#5a6065] hover:border-[#c8c8c2] hover:text-[#9b2c2c] dark:border-[#2c3138] dark:bg-[#1b1f24] dark:text-slate-300 dark:hover:text-rose-400 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="md:pl-60 flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-[#e2e3e1] bg-white/95 backdrop-blur-sm dark:border-[#2c3138] dark:bg-[#1b1f24]/95">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex h-10 items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Link href="/student" className="flex items-center gap-2.5 md:hidden">
                  <div className="flex h-8 w-8 items-center justify-center rounded bg-[#1f3a5f] text-white font-serif font-bold text-sm">
                    A
                  </div>
                  <span className="font-serif text-base font-bold text-[#1a1c1b] dark:text-white">
                    AttendifyAI{' '}
                    <span className="font-sans text-xs font-normal text-[#7e848a]">Student</span>
                  </span>
                </Link>
                <div className="hidden md:flex items-center gap-2 text-xs">
                  <span className="uppercase tracking-[0.08em] text-[#7e848a] dark:text-slate-400">
                    Student Portal
                  </span>
                  <span className="text-[#c8c8c2] dark:text-slate-600">/</span>
                  <span className="font-semibold text-[#1a1c1b] dark:text-white">
                    {activeNav?.label || 'Dashboard'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <NotificationBell />
                <span className="hidden text-xs font-medium text-[#5a6065] dark:text-slate-300 sm:inline">
                  {student?.student_name}
                  {student?.class ? ` · ${student.class}` : ''}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded border border-[#e2e2de] bg-white px-3 py-1.5 text-xs font-medium text-[#5a6065] hover:border-[#c8c8c2] hover:text-[#9b2c2c] dark:border-[#2c3138] dark:bg-[#1b1f24] dark:text-slate-300 dark:hover:text-rose-400 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>

            {/* Mobile horizontal nav */}
            <nav aria-label="Student navigation" className="flex gap-1.5 overflow-x-auto md:hidden">
              {navItems.map(({ path, label, icon: Icon }) => {
                const isActive = pathname === path;
                return (
                  <Link
                    key={path}
                    href={path}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex shrink-0 items-center gap-2 rounded px-3 py-1.5 text-xs transition-colors ${
                      isActive
                        ? 'bg-[#efefec] font-semibold text-[#032448] dark:bg-[#232830] dark:text-white'
                        : 'text-[#5a6065] hover:bg-[#efefec]/70 dark:text-slate-300 dark:hover:bg-[#232830]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {!isLoading && error && (
            <Notification type="error" message={error} />
          )}
          {!isLoading && !student && error ? null : children}
        </main>
      </div>
    </div>
  );
}
