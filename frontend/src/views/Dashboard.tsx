'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Users, GraduationCap, BookOpen, Calendar, ArrowRight, TrendingUp } from 'lucide-react';
import { api } from '../services/api';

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
      <motion.div variants={itemVariants}>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
          Dashboard
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Vue d'ensemble du systeme de gestion de presence
        </p>
      </motion.div>

      {/* Stats Cards */}
      <motion.div variants={itemVariants}>
        {statsError && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            Could not load live dashboard statistics: {statsError}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {cards.map((card, index) => {
            const Icon = card.icon;
            return (
              <Link
                href={card.link}
                key={index}
                className="card card-hover p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-brand-50 dark:bg-brand-900/20">
                    <Icon className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {isLoading ? (
                      <span className="inline-block w-12 h-7 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                    ) : (
                      <>
                        {card.value}{'suffix' in card ? card.suffix : ''}
                      </>
                    )}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {card.title}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{card.description}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </motion.div>

      {/* Quick Actions */}
      <motion.div variants={itemVariants}>
        <h2 className="text-lg font-medium text-slate-900 dark:text-white mb-4">
          Actions rapides
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {actions.map((action, index) => {
            const Icon = action.icon;
            return (
              <motion.div key={index} variants={itemVariants}>
                <Link
                  href={action.link}
                  className="block card card-hover p-5 group"
                >
                  <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-700 w-fit">
                    <Icon className="h-5 w-5 text-slate-600 dark:text-slate-300" />
                  </div>
                  
                  <h3 className="text-base font-medium text-slate-900 dark:text-white mt-4">
                    {action.title}
                  </h3>
                  
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {action.description}
                  </p>
                  
                  <div className="flex items-center text-brand-600 dark:text-brand-400 text-sm font-medium mt-4 group-hover:text-brand-700 dark:group-hover:text-brand-300">
                    <span>Open</span>
                    <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={`status-dot ${apiIsOnline ? 'status-online' : ''}`} />
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {apiIsOnline === null
                  ? 'Checking API status'
                  : apiIsOnline
                    ? 'API is online'
                    : 'API is unavailable'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {apiIsOnline === null
                  ? 'Checking backend connection'
                  : apiIsOnline
                    ? 'Connected to the backend health endpoint'
                    : 'Could not connect to the backend health endpoint'}
              </p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
            <span>
              API:{' '}
              <span className={apiIsOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                {apiIsOnline === null ? 'Checking' : apiIsOnline ? 'Online' : 'Offline'}
              </span>
            </span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}