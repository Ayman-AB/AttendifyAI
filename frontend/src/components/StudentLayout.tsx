'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link'; 
import { usePathname, useRouter } from 'next/navigation';
import { CalendarDays, ClipboardList, LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import Notification from './Notification';
import PortalSidebar, { PortalBrandIcon } from './PortalSidebar';
import { portalTheme } from './landing/landingFonts';

const navItems = [
  { path: '/student', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/student/attendance', label: 'Attendance history', icon: CalendarDays },
  { path: '/student/justifications', label: 'Justifications', icon: ClipboardList },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { student, role, error, isLoading, logout } = useAuth();
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);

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
      <div className="min-h-screen bg-[#f5f8ff] dark:bg-[#080d17] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#234c9e]"></div>
      </div>
    );
  }

  return (
    <div className={`${portalTheme} min-h-screen text-slate-900 dark:text-slate-100`}>
      {/* Desktop Hover-Expandable Sliding Sidebar */}
      <PortalSidebar
        brandHref="/student"
        portalSubtitle="Student Record"
        navAriaLabel="Student navigation"
        sections={[{ title: 'Academic Portal', items: navItems }]}
        pathname={pathname}
        onLogout={handleLogout}
        isPinned={isSidebarPinned}
        onTogglePin={() => setIsSidebarPinned((prev) => !prev)}
        footerExtra={(isExpanded) =>
          student ? (
            <div
              className={`overflow-hidden transition-all duration-200 ${
                isExpanded ? 'mb-3 max-h-20 opacity-100' : 'mb-0 max-h-0 opacity-0 pointer-events-none'
              }`}
            >
              <div className="rounded border border-[#dbe4f1] bg-white p-3 dark:border-[#28384e] dark:bg-[#101a2b]">
                <p className="truncate text-xs font-semibold text-[#1a1c1b] dark:text-white">
                  {student.student_name}
                </p>
                {student.class && (
                  <p className="mt-0.5 truncate text-[11px] text-[#5a6065] dark:text-slate-400">
                    {student.class}
                  </p>
                )}
              </div>
            </div>
          ) : null
        }
      />

      {/* Main Column */}
      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${
          isSidebarPinned ? 'md:pl-64' : 'md:pl-[72px]'
        }`}
      >
        <header className="sticky top-0 z-30 border-b border-[#dbe4f1] bg-white/95 backdrop-blur-sm dark:border-[#28384e] dark:bg-[#101a2b]/95">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex h-10 items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Link href="/student" className="flex items-center gap-2.5 md:hidden">
                  <PortalBrandIcon />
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
                  className="inline-flex items-center gap-1.5 rounded border border-[#dbe4f1] bg-white px-3 py-1.5 text-xs font-medium text-[#5a6065] hover:border-[#c8c8c2] hover:text-[#9b2c2c] dark:border-[#28384e] dark:bg-[#101a2b] dark:text-slate-300 dark:hover:text-rose-400 transition-colors"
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
                        ? 'bg-[#edf3ff] font-semibold text-[#1d4698] dark:bg-[#19273c] dark:text-white'
                        : 'text-[#5a6065] hover:bg-[#edf3ff]/70 dark:text-slate-300 dark:hover:bg-[#19273c]'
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
