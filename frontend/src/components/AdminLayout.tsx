'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, CalendarCheck, LayoutDashboard, GraduationCap, BookOpen, Menu, X, Sun, Moon, LogOut, Scan, ClipboardList } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import PortalSidebar, { PortalBrandIcon } from './PortalSidebar';
import { portalTheme } from './landing/landingFonts';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { role, isLoading, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);

  useEffect(() => {
    if (!isLoading && role !== 'admin') {
      router.replace('/login');
    }
  }, [role, isLoading, router]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navItems = [
    { path: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/admin/students', icon: Users, label: 'Students' },
    { path: '/admin/verify', icon: Scan, label: 'AI verification' },
    { path: '/admin/absences', icon: CalendarCheck, label: 'Absences' },
    { path: '/admin/justifications', icon: ClipboardList, label: 'Justifications' },
    { path: '/admin/professors', icon: GraduationCap, label: 'Professors' },
    { path: '/admin/classes', icon: BookOpen, label: 'Classes' },
  ];

  const activeNav = navItems.find((item) => item.path === pathname);

  const navSections = [
    {
      title: 'Overview',
      items: navItems.filter((item) => item.path === '/admin'),
    },
    {
      title: 'Attendance',
      items: navItems.filter((item) =>
        ['/admin/verify', '/admin/absences', '/admin/justifications'].includes(item.path)
      ),
    },
    {
      title: 'Directory',
      items: navItems.filter((item) =>
        ['/admin/students', '/admin/professors', '/admin/classes'].includes(item.path)
      ),
    },
  ];

  if (isLoading || role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#f5f8ff] dark:bg-[#080d17] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#234c9e]"></div>
      </div>
    );
  }

  return (
    <div className={`${portalTheme} min-h-screen text-slate-900 dark:text-slate-100 transition-colors duration-200`}>
      {/* Desktop Hover-Expandable Sliding Sidebar */}
      <PortalSidebar
        brandHref="/admin"
        portalSubtitle="Admin Registry"
        navAriaLabel="Admin navigation"
        sections={navSections}
        pathname={pathname}
        onLogout={handleLogout}
        isPinned={isSidebarPinned}
        onTogglePin={() => setIsSidebarPinned((prev) => !prev)}
        footerExtra={(isExpanded) => (
          <div className="mb-3 flex h-7 items-center justify-between px-3.5 text-xs text-[#5a6065] dark:text-slate-400">
            <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
              <span className="status-dot status-online shrink-0" />
              <span
                className={`transition-opacity duration-150 ${
                  isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                System Online
              </span>
            </span>
            <span
              className={`rounded border border-[#dbe4f1] bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#234c9e] dark:border-[#28384e] dark:bg-[#101a2b] dark:text-blue-300 transition-opacity duration-150 ${
                isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              Admin
            </span>
          </div>
        )}
      />

      {/* Main Column */}
      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${
          isSidebarPinned ? 'md:pl-64' : 'md:pl-[72px]'
        }`}
      >
        {/* Sticky Header */}
        <header
          className={`sticky top-0 z-30 border-b border-[#dbe4f1] bg-white/95 backdrop-blur-sm transition-shadow dark:border-[#28384e] dark:bg-[#101a2b]/95 ${
            scrolled ? 'shadow-sm' : ''
          }`}
        >
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Link href="/admin" className="flex items-center gap-2.5 md:hidden">
                <PortalBrandIcon />
                <span className="font-serif text-base font-bold text-[#1a1c1b] dark:text-white">
                  AttendifyAI
                </span>
              </Link>
              <div className="hidden md:flex items-center gap-2 text-xs">
                <span className="uppercase tracking-[0.08em] text-[#7e848a] dark:text-slate-400">
                  Administration
                </span>
                <span className="text-[#c8c8c2] dark:text-slate-600">/</span>
                <span className="font-semibold text-[#1a1c1b] dark:text-white">
                  {activeNav?.label || 'Dashboard'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <NotificationBell />
              <button
                onClick={toggleTheme}
                className="rounded p-2 text-[#5a6065] hover:bg-[#edf3ff] hover:text-[#1a1c1b] dark:text-slate-400 dark:hover:bg-[#19273c] dark:hover:text-white transition-colors"
                aria-label="Toggle theme"
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>
              <button
                onClick={handleLogout}
                className="hidden md:inline-flex items-center gap-1.5 rounded border border-[#dbe4f1] bg-white px-3 py-1.5 text-xs font-medium text-[#5a6065] hover:text-[#9b2c2c] hover:border-[#9b2c2c]/30 dark:border-[#28384e] dark:bg-[#101a2b] dark:text-slate-300 dark:hover:text-rose-400 transition-colors"
                aria-label="Logout"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden rounded p-2 text-[#5a6065] hover:bg-[#edf3ff] dark:text-slate-400 dark:hover:bg-[#19273c] transition-colors"
                aria-label="Toggle navigation menu"
              >
                {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="md:hidden border-t border-[#dbe4f1] bg-white dark:border-[#28384e] dark:bg-[#101a2b]"
              >
                <div className="px-4 py-3 space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        href={item.path}
                        onClick={() => setIsMenuOpen(false)}
                        className={`nav-link w-full ${isActive ? 'nav-link-active' : ''}`}
                      >
                        <Icon className="h-4 w-4 mr-3" />
                        {item.label}
                      </Link>
                    );
                  })}
                  <button
                    onClick={handleLogout}
                    className="nav-link w-full text-[#9b2c2c] dark:text-rose-400"
                  >
                    <LogOut className="h-4 w-4 mr-3" />
                    Logout
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* Main Content */}
        <main className="flex-1 py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-[#dbe4f1] bg-white dark:border-[#28384e] dark:bg-[#101a2b]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#7e848a] dark:text-slate-400">
                AttendifyAI Admin Panel
              </p>
              <div className="flex items-center gap-2">
                <span className="status-dot status-online" />
                <span className="text-xs text-[#7e848a] dark:text-slate-400">System Online</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
