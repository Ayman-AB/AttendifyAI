'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Users, GraduationCap, BookOpen, Calendar, ArrowRight, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import Notification from '../components/Notification';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

export default function Dashboard() {
  const [stats, setStats] = useState<{
    total_students: number;
    total_professors: number;
    total_classes: number;
    sessions_this_month: number;
    attendance_rate: number;
  } | null>(null);
  const [statsError, setStatsError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [apiIsOnline, setApiIsOnline] = useState<boolean | null>(null);

  useEffect(() => {
    void loadDashboard();
  }, []);

  const loadDashboard = async () => {
    const [statsResult, healthResult] = await Promise.allSettled([
      api.getDashboardStats(),
      api.checkHealth(),
    ]);

    if (statsResult.status === 'fulfilled' && statsResult.value.success) {
      setStats(statsResult.value.stats);
      setStatsError('');
    } else {
      setStatsError(
        statsResult.status === 'rejected'
          ? statsResult.reason instanceof Error
            ? statsResult.reason.message
            : 'Failed to load dashboard statistics'
          : 'Failed to load dashboard statistics'
      );
    }

    setApiIsOnline(
      healthResult.status === 'fulfilled' && healthResult.value.status === 'ok'
    );
    setIsLoading(false);
  };

  const cards = [
    {
      title: 'Students',
      value: stats?.total_students ?? 0,
      icon: Users,
      description: 'Registered students',
      link: '/admin/students',
    },
    {
      title: 'Professors',
      value: stats?.total_professors ?? 0,
      icon: GraduationCap,
      description: 'Professor accounts',
      link: '/admin/professors',
    },
    {
      title: 'Classes',
      value: stats?.total_classes ?? 0,
      icon: BookOpen,
      description: 'Created class groups',
      link: '/admin/classes',
    },
    {
      title: 'Sessions this month',
      value: stats?.sessions_this_month ?? 0,
      icon: Calendar,
      description: 'Attendance sessions',
      link: '/admin/absences',
    },
    {
      title: 'Attendance rate',
      value: stats?.attendance_rate ?? 0,
      suffix: '%',
      icon: TrendingUp,
      description: 'Across all recorded attendance',
      link: '/admin/absences',
    },
  ];

  const actions = [
    {
      title: 'Manage classes',
      description: 'Create a class and assign students or professors',
      icon: BookOpen,
      link: '/admin/classes',
    },
    {
      title: 'Review attendance',
      description: 'View attendance sessions and student absences',
      icon: Calendar,
      link: '/admin/absences',
    },
    {
      title: 'Manage students',
      description: 'Register, edit, and manage student profiles',
      icon: Users,
      link: '/admin/students',
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="border-b border-[#dbe4f1] pb-5 dark:border-[#28384e]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
          Academic Registry
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
          Vue d&apos;ensemble du systeme de gestion de presence
        </p>
      </motion.div>

      {/* Stats Cards */}
      <motion.div variants={itemVariants}>
        {statsError && (
          <Notification type="error" message={statsError} />
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {cards.map((card, index) => {
            const Icon = card.icon;
            return (
              <Link
                href={card.link}
                key={index}
                className="block rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 transition-colors hover:border-[#234c9e]/50 dark:border-[#28384e] dark:bg-[#101a2b] dark:hover:border-blue-400/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
                    {card.title}
                  </p>
                  <div className="rounded bg-[#ecf3ff] p-1.5 text-[#234c9e] dark:bg-[#234c9e]/30 dark:text-blue-300">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="font-serif text-3xl font-semibold text-[#1a1c1b] dark:text-white tabular-nums">
                    {isLoading ? (
                      <span className="inline-block h-8 w-14 rounded bg-[#edf3ff] dark:bg-[#19273c] animate-pulse" />
                    ) : (
                      <>
                        {card.value}{'suffix' in card ? card.suffix : ''}
                      </>
                    )}
                  </p>
                  <p className="mt-2 text-xs text-[#7e848a] dark:text-slate-400">
                    {card.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </motion.div>

      {/* Quick Actions */}
      <motion.div variants={itemVariants}>
        <h2 className="mb-4 font-serif text-xl font-semibold text-[#1a1c1b] dark:text-white">
          Quick actions
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {actions.map((action, index) => {
            const Icon = action.icon;
            return (
              <motion.div key={index} variants={itemVariants}>
                <Link
                  href={action.link}
                  className="group block rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 transition-colors hover:border-[#234c9e]/50 dark:border-[#28384e] dark:bg-[#101a2b] dark:hover:border-blue-400/40"
                >
                  <div className="w-fit rounded bg-[#ecf3ff] p-2.5 text-[#234c9e] dark:bg-[#234c9e]/30 dark:text-blue-300">
                    <Icon className="h-5 w-5" />
                  </div>

                  <h3 className="mt-4 font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">
                    {action.title}
                  </h3>

                  <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
                    {action.description}
                  </p>

                  <div className="mt-4 flex items-center text-xs font-semibold uppercase tracking-[0.06em] text-[#234c9e] group-hover:text-[#152740] dark:text-blue-300 dark:group-hover:text-blue-200">
                    <span>Open</span>
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        variants={itemVariants}
        className="rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-4 dark:border-[#28384e] dark:bg-[#101a2b]"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={`status-dot ${apiIsOnline ? 'status-online' : ''}`} />
            <div>
              <p className="text-sm font-medium text-[#1a1c1b] dark:text-white">
                {apiIsOnline === null
                  ? 'Checking API status'
                  : apiIsOnline
                    ? 'API is online'
                    : 'API is unavailable'}
              </p>
              <p className="text-xs text-[#5a6065] dark:text-slate-400">
                {apiIsOnline === null
                  ? 'Checking backend connection'
                  : apiIsOnline
                    ? 'Connected to the backend health endpoint'
                    : 'Could not connect to the backend health endpoint'}
              </p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-6 text-xs text-[#5a6065] dark:text-slate-400">
            <span>
              API:{' '}
              <span className={apiIsOnline ? 'font-semibold text-[#2f6b4f] dark:text-emerald-400' : 'font-semibold text-[#9b2c2c] dark:text-rose-400'}>
                {apiIsOnline === null ? 'Checking' : apiIsOnline ? 'Online' : 'Offline'}
              </span>
            </span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}