'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Menu, X, Sun, Moon, LogOut, User, Scan } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export default function ProfessorLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { user, role, isLoading, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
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

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navItems = [
    { path: '/professor', icon: LayoutDashboard, label: 'Tableau de Bord & Appel' },
    { path: '/professor/verify', icon: Scan, label: 'Scan Caméra' },
  ];

  const activeNav = navItems.find((item) => item.path === pathname);

  if (isLoading || role !== 'professor') {
    return (
      <div className="min-h-screen bg-[#f9f9f7] dark:bg-[#14171a] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#1f3a5f]"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9f9f7] text-[#1a1c1b] dark:bg-[#14171a] dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Persistent Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col justify-between border-r border-[#e2e3e1] bg-[#f9f9f7] dark:border-[#2c3138] dark:bg-[#181b1f] md:flex">
        <div>
          <div className="flex h-16 items-center border-b border-[#e2e3e1] px-5 dark:border-[#2c3138]">
            <Link href="/professor" className="flex items-center gap-3 group">
              <div className="flex h-8 w-8 items-center justify-center rounded bg-[#1f3a5f] text-white font-serif font-bold text-sm">
                A
              </div>
              <div>
                <p className="font-serif text-base font-bold leading-none text-[#1a1c1b] dark:text-white">
                  AttendifyAI
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
                  Faculty Portal
                </p>
              </div>
            </Link>
          </div>

          <nav aria-label="Professor navigation" className="px-3 py-5">
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-500">
              Instruction
            </p>
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={`flex items-center gap-3 px-3 py-2 text-sm rounded transition-colors border-l-2 ${
                      isActive
                        ? 'border-[#032448] bg-[#efefec] text-[#032448] font-semibold dark:border-blue-400 dark:bg-[#232830] dark:text-white'
                        : 'border-transparent text-[#5a6065] hover:bg-[#efefec]/70 hover:text-[#1a1c1b] font-medium dark:text-slate-400 dark:hover:bg-[#232830]/60 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>

        <div className="border-t border-[#e2e3e1] p-4 dark:border-[#2c3138]">
          <div className="mb-3 rounded border border-[#e2e2de] bg-white p-3 dark:border-[#2c3138] dark:bg-[#1b1f24]">
            <p className="truncate text-xs font-semibold text-[#1a1c1b] dark:text-white">
              {user?.professor_name}
            </p>
            {user?.department && (
              <p className="mt-0.5 truncate text-[11px] text-[#5a6065] dark:text-slate-400">
                {user.department}
              </p>
            )}
          </div>
          <button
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
        {/* Sticky Top Header */}
        <header
          className={`sticky top-0 z-30 border-b border-[#e2e3e1] bg-white/95 backdrop-blur-sm transition-shadow dark:border-[#2c3138] dark:bg-[#1b1f24]/95 ${
            scrolled ? 'shadow-sm' : ''
          }`}
        >
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Link href="/professor" className="flex items-center gap-2.5 md:hidden">
                <div className="flex h-8 w-8 items-center justify-center rounded bg-[#1f3a5f] text-white font-serif font-bold text-sm">
                  A
                </div>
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
                  className="flex items-center gap-2.5 rounded border border-[#e2e2de] bg-[#fafaf8] px-2.5 py-1.5 text-xs hover:bg-[#efefec] dark:border-[#2c3138] dark:bg-[#14171a] dark:hover:bg-[#232830] transition-colors"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded bg-[#f2f5f8] text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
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
                      className="absolute top-full right-0 mt-2 w-72 rounded-md border border-[#e2e2de] bg-white p-4 shadow-lg z-50 dark:border-[#2c3138] dark:bg-[#1b1f24]"
                    >
                      <div className="flex items-start gap-3 pb-3 border-b border-[#e2e2de] dark:border-[#2c3138]">
                        <div className="w-10 h-10 rounded bg-[#f2f5f8] dark:bg-[#1f3a5f]/30 flex items-center justify-center flex-shrink-0">
                          <User className="w-5 h-5 text-[#1f3a5f] dark:text-blue-300" />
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
                onClick={toggleTheme}
                className="rounded p-2 text-[#5a6065] hover:bg-[#efefec] hover:text-[#1a1c1b] dark:text-slate-400 dark:hover:bg-[#232830] dark:hover:text-white transition-colors"
                aria-label="Toggle theme"
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>

              <button
                onClick={handleLogout}
                className="hidden md:inline-flex items-center gap-1.5 rounded border border-[#e2e2de] bg-white px-3 py-1.5 text-xs font-medium text-[#5a6065] hover:text-[#9b2c2c] hover:border-[#9b2c2c]/30 dark:border-[#2c3138] dark:bg-[#1b1f24] dark:text-slate-300 dark:hover:text-rose-400 transition-colors"
                aria-label="Logout"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>

              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden rounded p-2 text-[#5a6065] hover:bg-[#efefec] dark:text-slate-400 dark:hover:bg-[#232830] transition-colors"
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
                className="md:hidden border-t border-[#e2e3e1] bg-white dark:border-[#2c3138] dark:bg-[#1b1f24]"
              >
                <div className="px-4 py-3 space-y-1">
                  <div className="pb-3 mb-2 border-b border-[#e2e2de] dark:border-[#2c3138]">
                    <p className="font-medium text-sm text-[#1a1c1b] dark:text-white">{user?.professor_name}</p>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">{user?.email}</p>
                  </div>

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
        <footer className="border-t border-[#e2e3e1] bg-white dark:border-[#2c3138] dark:bg-[#1b1f24]">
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
