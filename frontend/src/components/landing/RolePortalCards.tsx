'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  ScanFace,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import styles from '../../views/LandingPage.module.css';
import {
  AnimatedCounter,
  MagneticAction,
  STUDIO_EASE,
} from './MotionPrimitives';

const LEDGER_FEED = [
  { id: 'IL-2 · Cohort Assignment', status: 'Synced', tone: 'blue' },
  { id: 'Absence Justification #104', status: 'Approved', tone: 'emerald' },
  { id: 'CS-1 · Biometric Enrollment', status: 'Verified', tone: 'blue' },
  { id: 'Petition #109 · Medical PDF', status: 'Approved', tone: 'emerald' },
] as const;

function SpotlightBentoShell({
  children,
  className = '',
  delay = 0,
  spotColor = 'rgba(37, 99, 235, 0.12)',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  spotColor?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [spot, setSpot] = useState({ x: 0, y: 0, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(pointer: fine) and (min-width: 1024px)').matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({
      x: Math.round(e.clientX - rect.left),
      y: Math.round(e.clientY - rect.top),
      active: true,
    });
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.48, delay, ease: STUDIO_EASE }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className={`group relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(320px circle at ${spot.x}px ${spot.y}px, ${spotColor}, transparent 72%)`,
        }}
      />
      {children}
    </motion.div>
  );
}

export default function RolePortalCards() {
  const shouldReduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(rootRef, { once: false, amount: 0.15 });

  const [ledgerOffset, setLedgerOffset] = useState(0);
  const [kioskPresent, setKioskPresent] = useState(true);

  useEffect(() => {
    if (shouldReduceMotion || !isInView) return;
    const id = window.setInterval(() => {
      setLedgerOffset((prev) => (prev + 1) % LEDGER_FEED.length);
      setKioskPresent((prev) => !prev);
    }, 2400);
    return () => window.clearInterval(id);
  }, [shouldReduceMotion, isInView]);

  const visibleRows = [
    LEDGER_FEED[ledgerOffset % LEDGER_FEED.length],
    LEDGER_FEED[(ledgerOffset + 1) % LEDGER_FEED.length],
  ];

  return (
    <div ref={rootRef} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Portal 1: Admin Registry (Crisp Architectural Surface) */}
      <SpotlightBentoShell
        delay={0}
        className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-900/10 bg-slate-50/70 p-7 transition-colors duration-300 hover:border-slate-900/20 dark:border-white/10 dark:bg-[#0B0D14] dark:hover:border-white/20"
      >
        <div className="relative">
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
              <ShieldCheck className="h-4 w-4" />
              Administration
            </span>
            <span
              className={`${styles.landingMono} text-[11px] text-slate-400 dark:text-slate-500`}
            >
              /admin/*
            </span>
          </div>

          <h3
            className={`${styles.landingDisplay} text-2xl font-semibold tracking-tight text-slate-950 dark:text-white`}
          >
            Admin Registry
          </h3>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Manage academic cohorts, student biometric enrollments, faculty
            assignments, absence audits, and justification approvals.
          </p>

          {/* Animated Ledger Table Mockup */}
          <div className="mt-6 rounded-xl border border-slate-900/10 bg-white p-3.5 dark:border-white/10 dark:bg-[#06070B]">
            <div className="mb-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Cohort &amp; Petition Ledger</span>
              <span
                className={`${styles.landingMono} text-[11px] text-emerald-600 dark:text-emerald-400`}
              >
                RBAC Enforced
              </span>
            </div>
            <div className="space-y-2">
              {visibleRows.map((row, idx) => (
                <motion.div
                  key={`${row.id}-${ledgerOffset}-${idx}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8, x: -4 }}
                  animate={{ opacity: 1, y: 0, x: 0 }}
                  transition={{ duration: 0.35, delay: shouldReduceMotion ? 0 : idx * 0.065, ease: STUDIO_EASE }}
                  className="flex items-center justify-between rounded-lg border border-slate-900/[0.08] bg-slate-50/70 px-3 py-2 text-xs dark:border-white/[0.08] dark:bg-[#0D1018]"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        row.tone === 'emerald' ? 'bg-emerald-500' : 'bg-blue-500'
                      }`}
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {row.id}
                    </span>
                  </div>
                  <span
                    className={`${styles.landingMono} rounded px-2 py-0.5 text-[10px] font-medium ${
                      row.tone === 'emerald'
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {row.status}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        <MagneticAction
          href="/login"
          strength={4}
          className="relative mt-6 inline-flex w-fit items-center gap-1.5 rounded-md text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
        >
          <span>Access Admin Registry</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
        </MagneticAction>
      </SpotlightBentoShell>

      {/* Portal 2: Professor Portal (High-Contrast Dark Studio Surface) */}
      <SpotlightBentoShell
        delay={0.08}
        spotColor="rgba(59, 130, 246, 0.16)"
        className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-900/15 bg-slate-950 p-7 text-white transition-colors duration-300 hover:border-blue-500/40 dark:border-white/[0.12] dark:bg-[#0D1018] dark:hover:border-white/25"
      >
        <div className="relative">
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-blue-400">
              <GraduationCap className="h-4 w-4" />
              Faculty
            </span>
            <span className={`${styles.landingMono} text-[11px] text-slate-400`}>
              /professor/*
            </span>
          </div>

          <h3
            className={`${styles.landingDisplay} text-2xl font-semibold tracking-tight text-white`}
          >
            Professor Portal
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Launch group photo verification or live kiosk check-ins scoped to
            assigned classes, review sheets, and adjust statuses.
          </p>

          {/* Animated Kiosk Toggle Mockup */}
          <div className="mt-6 rounded-xl border border-white/10 bg-[#06070B] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                  <ScanFace className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">
                    Kiosk Check-In Mode
                  </p>
                  <p className={`${styles.landingMono} text-[10px] text-slate-400`}>
                    1.5s loop · {kioskPresent ? 'cos 0.61' : 'cos 0.44'}
                  </p>
                </div>
              </div>

              <motion.span
                key={String(kioskPresent)}
                initial={shouldReduceMotion ? false : { opacity: 0.5, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.32, ease: STUDIO_EASE }}
                className={`${styles.landingMono} inline-flex min-w-[74px] items-center justify-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium ${
                  kioskPresent
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-blue-500/15 text-blue-300'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {kioskPresent ? 'Present' : 'Scanning'}
              </motion.span>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2 text-center text-[11px]">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] py-1.5 font-medium text-slate-200">
                Group Capture
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] py-1.5 font-medium text-slate-200">
                Manual Lock
              </div>
            </div>
          </div>
        </div>

        <MagneticAction
          href="/login"
          strength={4}
          className="relative mt-6 inline-flex w-fit items-center gap-1.5 rounded-md text-xs font-semibold text-blue-400 transition-colors hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <span>Access Faculty Portal</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
        </MagneticAction>
      </SpotlightBentoShell>

      {/* Portal 3: Student Record (Open Full-Width Editorial Row + Animated Gauge) */}
      <SpotlightBentoShell
        delay={0.14}
        spotColor="rgba(16, 185, 129, 0.08)"
        className="lg:col-span-12 rounded-2xl border border-slate-900/10 bg-white p-7 transition-colors duration-300 hover:border-slate-900/20 dark:border-white/10 dark:bg-[#0B0D14] dark:hover:border-white/20"
      >
        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <UserCheck className="h-4 w-4" />
                Students
              </span>
              <span
                className={`${styles.landingMono} text-[11px] text-slate-400 dark:text-slate-500`}
              >
                /student/*
              </span>
            </div>

            <h3
              className={`${styles.landingDisplay} text-2xl font-semibold tracking-tight text-slate-950 dark:text-white`}
            >
              Student Record
            </h3>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Track personal attendance rates across courses, inspect session
              history, and upload supporting absence documents with real-time
              decision tracking.
            </p>

            <MagneticAction
              href="/login"
              strength={4}
              className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-md text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              <span>Access Student Record</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
            </MagneticAction>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-900/10 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-[#06070B]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                Personal Standing Overview
              </span>
              <span
                className={`${styles.landingMono} rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300`}
              >
                Excused Excluded
              </span>
            </div>

            {/* Animated Attendance Rate Gauge (composited scaleX) */}
            <div className="mt-3.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Verified semester standing
                </span>
                <span
                  className={`${styles.landingMono} font-semibold text-emerald-700 dark:text-emerald-400`}
                >
                  <AnimatedCounter to={96.4} decimals={1} suffix="%" />
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
                <motion.div
                  initial={shouldReduceMotion ? { scaleX: 0.964 } : { scaleX: 0 }}
                  whileInView={{ scaleX: 0.964 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.9, delay: 0.15, ease: STUDIO_EASE }}
                  style={{ transformOrigin: 'left center' }}
                  className="h-full w-full rounded-full bg-emerald-500"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-900/[0.08] bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#0D1018]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  History
                </p>
                <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                  Newest First
                </p>
              </div>
              <div className="rounded-lg border border-slate-900/[0.08] bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#0D1018]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Petitions
                </p>
                <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                  Evidence PDF/Img
                </p>
              </div>
              <div className="rounded-lg border border-slate-900/[0.08] bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#0D1018]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Alerts
                </p>
                <p className="mt-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Instant Sync
                </p>
              </div>
            </div>
          </div>
        </div>
      </SpotlightBentoShell>
    </div>
  );
}
