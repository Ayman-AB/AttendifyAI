'use client';

import Link from 'next/link'; 
import { usePathname, useRouter } from 'next/navigation';
import { Bell, BellRing, CalendarDays, ClipboardList, LayoutDashboard, LogOut, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from './ui';

const navItems = [
  { path: '/student', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/student/attendance', label: 'Attendance history', icon: CalendarDays },
  { path: '/student/justifications', label: 'Justifications', icon: ClipboardList },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { student, logout } = useAuth();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(event.target as Node)
      ) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [notificationsOpen]);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-white">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <Link href="/student" className="text-lg font-semibold">
              AttendifyAI <span className="text-sm font-normal text-slate-500">Student</span>
            </Link>
            <div className="flex items-center gap-3">
              <div ref={notificationsRef} className="relative">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  aria-controls="student-notifications-panel"
                  title="Notifications"
                  onClick={() => setNotificationsOpen((open) => !open)}
                  className={`relative shrink-0 rounded-full transition-colors ${
                    notificationsOpen
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Bell className="h-5 w-5" />
                </Button>
                {notificationsOpen && (
                  <Card
                    id="student-notifications-panel"
                    role="dialog"
                    aria-labelledby="student-notifications-title"
                    className="absolute right-0 top-full z-[60] mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden border-slate-200 bg-white p-0 shadow-xl shadow-slate-900/10 ring-slate-200/80 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30 dark:ring-slate-700"
                  >
                    <CardHeader className="flex grid-cols-none flex-row items-center justify-between border-b border-slate-100 px-4 py-4 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                          <BellRing className="h-5 w-5" />
                        </div>
                        <div>
                          <CardTitle id="student-notifications-title">Notifications</CardTitle>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Attendance and justification updates
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant="secondary" className="rounded-full px-2 text-[11px]">
                          0 new
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Close notifications"
                          onClick={() => setNotificationsOpen(false)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="px-5 py-8 text-center">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                        <Bell className="h-6 w-6" />
                      </div>
                      <p className="mt-4 text-sm font-semibold">You're all caught up</p>
                      <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-slate-500 dark:text-slate-400">
                        New attendance records and justification updates will show up here.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
              <span className="hidden text-sm text-slate-600 dark:text-slate-300 sm:inline">
                {student?.student_name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
          <nav aria-label="Student navigation" className="flex gap-2 overflow-x-auto">
            {navItems.map(({ path, label, icon: Icon }) => {
              const isActive = pathname === path;
              return (
                <Link
                  key={path}
                  href={path}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
