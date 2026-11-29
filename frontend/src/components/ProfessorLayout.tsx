'use client';

import Link from 'next/link';
import { flushSync } from 'react-dom';
import styles from './ProfessorTheme.module.css';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Menu, X, Sun, Moon, LogOut, User, Scan } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import PortalSidebar, { PortalBrandIcon } from './PortalSidebar';
import { portalTheme } from './landing/landingFonts';

export default function ProfessorLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { user, role, isLoading, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLoading && role !== 'professor') {
      router.replace('/login');
    }
  }, [role, isLoading, router]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };

    if (showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileDropdown]);

  const changeTheme = () => {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      toggleTheme();
      return;
    }
    document.startViewTransition(() => flushSync(toggleTheme));
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navItems = [
    { path: '/professor', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/professor/classes', icon: User, label: 'My classes' },
    { path: '/professor/verify', icon: Scan, label: 'Camera scan' },
  ];

  const navPath = pathname.startsWith('/professor/classes/') ? '/professor/classes' : pathname;
  const activeNav = navItems.find((item) => item.path === navPath);

  if (isLoading || role !== 'professor') {
    return (
      <div className="min-h-screen bg-[#f5f8ff] dark:bg-[#080d17] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#234c9e]"></div>
      </div>
    );
  }

  return (
    <div className={`${portalTheme} ${styles.portal} min-h-screen text-slate-900 dark:text-slate-100 transition-colors duration-200`}>
      {/* Desktop Hover-Expandable Sliding Sidebar */}
      <PortalSidebar
        brandHref="/professor"
        portalSubtitle="Faculty Portal"
        navAriaLabel="Professor navigation"
        sections={[{ title: 'Instruction', items: navItems }]}
        pathname={navPath}
        onLogout={handleLogout}
        isPinned={isSidebarPinned}
        onTogglePin={() => setIsSidebarPinned((prev) => !prev)}
        footerExtra={(isExpanded) => (
          <div
            className={`overflow-hidden transition-all duration-200 ${
              isExpanded ? 'mb-3 max-h-20 opacity-100' : 'mb-0 max-h-0 opacity-0 pointer-events-none'
            }`}
          >
            <div className="rounded border border-[#dbe4f1] bg-white p-3 dark:border-[#28384e] dark:bg-[#101a2b]">
              <p className="truncate text-xs font-semibold text-[#1a1c1b] dark:text-white">
                {user?.professor_name}
              </p>
              {user?.department && (
                <p className="mt-0.5 truncate text-[11px] text-[#5a6065] dark:text-slate-400">
                  {user.department}
                </p>
              )}
            </div>
          </div>
        )}
      />

      {/* Main Column */}
      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${
          isSidebarPinned ? 'md:pl-64' : 'md:pl-[72px]'
        }`}
      >
        {/* Sticky Top Header */}
        <header
          className={`sticky top-0 z-30 border-b border-[#dbe4f1] bg-white/95 backdrop-blur-sm transition-shadow dark:border-[#28384e] dark:bg-[#101a2b]/95 ${
            scrolled ? 'shadow-sm' : ''
          }`}
        >
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Link href="/professor" className="flex items-center gap-2.5 md:hidden">
                <PortalBrandIcon />
                <span className="font-serif text-base font-bold text-[#1a1c1b] dark:text-white">
                  AttendifyAI
                </span>
              </Link>
              <div className="hidden md:flex items-center gap-2 text-xs">
                <span className="uppercase tracking-[0.08em] text-[#7e848a] dark:text-slate-400">
                  Faculty Portal
                </span>
                <span className="text-[#c8c8c2] dark:text-slate-600">/</span>
                <span className="font-semibold text-[#1a1c1b] dark:text-white">
                  {activeNav?.label || 'Dashboard'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* User Info & Profile Dropdown */}
              <div ref={profileRef} className="hidden md:flex items-center gap-2 relative">
                <button
                  onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                  className="flex items-center gap-2.5 rounded border border-[#dbe4f1] bg-[#fafaf8] px-2.5 py-1.5 text-xs hover:bg-[#edf3ff] dark:border-[#28384e] dark:bg-[#080d17] dark:hover:bg-[#19273c] transition-colors"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded bg-[#ecf3ff] text-[#234c9e] dark:bg-[#234c9e]/30 dark:text-blue-300">
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <span className="font-medium text-[#1a1c1b] dark:text-white max-w-[140px] truncate">
                    {user?.professor_name}
                  </span>
                </button>

                {/* Profile Dropdown */}
                <AnimatePresence>
                  {showProfileDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="absolute top-full right-0 mt-2 w-72 rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-4 shadow-lg z-50 dark:border-[#28384e] dark:bg-[#101a2b]"
                    >
                      <div className="flex items-start gap-3 pb-3 border-b border-[#dbe4f1] dark:border-[#28384e]">
                        <div className="w-10 h-10 rounded bg-[#ecf3ff] dark:bg-[#234c9e]/30 flex items-center justify-center flex-shrink-0">
                          <User className="w-5 h-5 text-[#234c9e] dark:text-blue-300" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-serif font-semibold text-[#1a1c1b] dark:text-white truncate">
                            {user?.professor_name}
                          </p>
                          <p className="text-xs text-[#5a6065] dark:text-slate-400 truncate">
                            {user?.email}
                          </p>
                        </div>
                      </div>
                      <div className="pt-3 space-y-2 text-xs">
                        {user?.department && (
                          <div className="flex justify-between">
                            <span className="text-[#7e848a] dark:text-slate-400">Department:</span>
                            <span className="font-medium text-[#1a1c1b] dark:text-white">{user.department}</span>
                          </div>
                        )}
                        {user?.subject && (
                          <div className="flex justify-between">
                            <span className="text-[#7e848a] dark:text-slate-400">Subject:</span>
                            <span className="font-medium text-[#1a1c1b] dark:text-white">{user.subject}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-[#7e848a] dark:text-slate-400">ID:</span>
                          <span className="font-mono font-medium text-[#1a1c1b] dark:text-white">{user?.professor_id}</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                onClick={changeTheme}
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

          {/* Mobile Navigation */}
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="md:hidden border-t border-[#dbe4f1] bg-white dark:border-[#28384e] dark:bg-[#101a2b]"
              >
                <div className="px-4 py-3 space-y-1">
                  <div className="pb-3 mb-2 border-b border-[#dbe4f1] dark:border-[#28384e]">
                    <p className="font-medium text-sm text-[#1a1c1b] dark:text-white">{user?.professor_name}</p>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">{user?.email}</p>
                  </div>

                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = navPath === item.path;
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
                AttendifyAI - Attendance Verification
              </p>
              <div className="flex items-center gap-2">
                <span className="status-dot status-online" />
                <span className="text-xs text-[#7e848a] dark:text-slate-400">Ready</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
