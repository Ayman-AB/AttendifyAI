'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import styles from './LandingPage.module.css';
import {
  bricolageGrotesque,
  geistSans,
  geistMono,
} from '../components/landing/landingFonts';
import { useSmoothScroll } from '../components/landing/useSmoothScroll';
import {
  MagneticAction,
  MaskedLineReveal,
  STUDIO_EASE,
} from '../components/landing/MotionPrimitives';
import BiometricHeroCard from '../components/landing/BiometricHeroCard';
import TechMarquee from '../components/landing/TechMarquee';
import WorkflowSpotlightGrid from '../components/landing/WorkflowSpotlightGrid';
import RolePortalCards from '../components/landing/RolePortalCards';

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();
  const [isScrolled, setIsScrolled] = useState(false);
  const [enableDesktopMotion, setEnableDesktopMotion] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);

  useSmoothScroll(!shouldReduceMotion);

  useEffect(() => {
    const updateMedia = () => {
      setEnableDesktopMotion(
        window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches
      );
    };
    const onScroll = () => {
      setIsScrolled(window.scrollY > 16);
    };
    updateMedia();
    onScroll();
    window.addEventListener('resize', updateMedia, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', updateMedia);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const parallaxActive = enableDesktopMotion && !shouldReduceMotion;
  const dotGridY = useTransform(heroScroll, [0, 1], parallaxActive ? [0, -48] : [0, 0]);
  const cardParallaxY = useTransform(heroScroll, [0, 1], parallaxActive ? [0, -32] : [0, 0]);

  return (
    <div
      className={`${bricolageGrotesque.variable} ${geistSans.variable} ${geistMono.variable} ${styles.landingRoot} relative min-h-screen overflow-x-clip bg-white text-slate-950 antialiased selection:bg-blue-600/15 selection:text-blue-700 dark:bg-[#05060A] dark:text-slate-100 dark:selection:bg-blue-500/30 dark:selection:text-blue-200`}
    >
      {/* Subtle Single-Accent Ambient Field + Parallax Dot Matrix */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className={`absolute inset-x-0 top-0 h-[720px] ${styles.landingAmbientField}`}
        />
        <motion.div
          style={parallaxActive ? { y: dotGridY } : undefined}
          className={`absolute inset-x-0 top-0 h-[720px] will-change-transform ${styles.landingDotGrid}`}
        />
      </div>

      {/* Minimalist Sticky Glass Header */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ease-out ${
          isScrolled
            ? 'border-b border-slate-900/10 bg-white/85 py-2.5 backdrop-blur-xl dark:border-white/10 dark:bg-[#05060A]/85'
            : 'border-b border-transparent bg-transparent py-4'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="group inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#05060A]"
          >
            <svg
              aria-hidden="true"
              viewBox="80 102 295 292"
              className="h-9 w-9 shrink-0 overflow-hidden rounded-lg transition-transform duration-300 group-hover:scale-105"
            >
              <image href="/attendifyai-logo.png" width="1600" height="533" />
            </svg>
            <div className="leading-tight">
              <div
                className={`${styles.landingDisplay} text-sm font-semibold tracking-tight text-slate-950 dark:text-white`}
              >
                AttendifyAI
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Academic Portal
              </div>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-400 md:flex"
          >
            <a
              href="#workflow"
              className="rounded px-1.5 py-1 transition-colors duration-200 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:text-white"
            >
              Workflow
            </a>
            <a
              href="#portals"
              className="rounded px-1.5 py-1 transition-colors duration-200 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:text-white"
            >
              Portals
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-900/[0.12] bg-white text-slate-700 transition-colors duration-200 hover:border-slate-900/25 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-white/[0.12] dark:bg-[#0B0D14] dark:text-slate-200 dark:hover:border-white/25 dark:hover:bg-white/5"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <MagneticAction
              href="/login"
              strength={4}
              className="group inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white transition-colors duration-200 hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#05060A] sm:text-sm"
            >
              <span>Sign in</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
            </MagneticAction>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Asymmetric High-Contrast Editorial Hero */}
        <section
          ref={heroRef}
          className="relative mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-24"
        >
          <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy Column (7 cols — bold display scale) */}
            <div className="lg:col-span-7 lg:pb-24">
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: STUDIO_EASE }}
                className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-slate-900/[0.12] bg-slate-50 px-3.5 py-1.5 dark:border-white/[0.12] dark:bg-white/[0.04]"
              >
                <span className="relative flex h-2 w-2">
                  {!shouldReduceMotion && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Biometric Classroom Ledger
                </span>
              </motion.div>

              <h1
                className={`${styles.landingDisplay} text-[clamp(3rem,7vw,6rem)] font-bold leading-[0.98] tracking-[-0.035em] text-slate-950 dark:text-white lg:w-[106%]`}
              >
                <MaskedLineReveal delay={0.04}>
                  University attendance
                </MaskedLineReveal>
                <MaskedLineReveal delay={0.12}>
                  verification, recorded
                </MaskedLineReveal>
                <MaskedLineReveal delay={0.2}>
                  <span className={styles.landingWordGradient}>
                    seamlessly.
                  </span>
                </MaskedLineReveal>
              </h1>

              <motion.p
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.48,
                  delay: shouldReduceMotion ? 0 : 0.3,
                  ease: STUDIO_EASE,
                }}
                className="mt-7 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400 sm:text-lg"
              >
                AttendifyAI equips academic institutions with automated, audited
                classroom attendance tracking through facial recognition,
                real-time kiosk check-ins, and structured absence justification
                workflows.
              </motion.p>

              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.48,
                  delay: shouldReduceMotion ? 0 : 0.38,
                  ease: STUDIO_EASE,
                }}
                className="mt-9 flex flex-wrap items-center gap-3.5"
              >
                <MagneticAction
                  href="/login"
                  strength={6}
                  className="group inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#05060A]"
                >
                  <span>Sign in to your account</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </MagneticAction>

                <MagneticAction
                  href="#workflow"
                  nativeAnchor
                  strength={5}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-900/15 bg-white px-5 py-3.5 text-sm font-semibold text-slate-900 transition-colors duration-200 hover:border-slate-900/30 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-white/15 dark:bg-transparent dark:text-slate-100 dark:hover:border-white/30 dark:hover:bg-white/[0.04]"
                >
                  Explore workflow
                </MagneticAction>
              </motion.div>

              <motion.ul
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.48,
                  delay: shouldReduceMotion ? 0 : 0.46,
                  ease: STUDIO_EASE,
                }}
                className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-slate-900/10 pt-6 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-400"
              >
                <li className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>Role-scoped JWT security</span>
                </li>
                <li className="inline-flex items-center gap-2">
                  <Camera className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  <span>Group photo &amp; live kiosk scan</span>
                </li>
                <li className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Audited absence petitions</span>
                </li>
              </motion.ul>
            </div>

            {/* Right Overlapping Hero Card Column (5 cols overlapping downward on desktop) */}
            <div className="relative z-20 pb-8 lg:col-span-5 lg:translate-y-12 lg:pb-0">
              <BiometricHeroCard parallaxY={cardParallaxY} />
            </div>
          </div>
        </section>

        {/* Discreet Technology Marquee Band (with clearance for overlapping Hero Card) */}
        <div className="mt-8 lg:mt-20">
          <TechMarquee />
        </div>

        {/* Workflow Editorial Scroll Section */}
        <section
          id="workflow"
          className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28"
        >
          <WorkflowSpotlightGrid />
        </section>

        {/* Role Portals Bento Section */}
        <section
          id="portals"
          className="relative border-t border-slate-900/10 py-20 dark:border-white/10 sm:py-24 lg:py-28"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-14 max-w-2xl">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
                Dedicated Access
              </p>
              <MaskedLineReveal trigger="inView" className="mt-2.5">
                <h2
                  className={`${styles.landingDisplay} text-3xl font-semibold leading-[1.05] tracking-[-0.03em] text-slate-950 dark:text-white sm:text-4xl`}
                >
                  Role-scoped portals for every university member
                </h2>
              </MaskedLineReveal>
            </div>

            <RolePortalCards />
          </div>
        </section>

        {/* Final Contrast CTA Band */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: STUDIO_EASE }}
            className="rounded-2xl border border-slate-900/[0.12] bg-slate-950 p-8 text-white dark:border-white/[0.12] dark:bg-[#0B0D14] sm:p-12"
          >
            <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-blue-400">
                  Biometric Classroom Ledger
                </p>
                <h2
                  className={`${styles.landingDisplay} mt-2.5 text-2xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-4xl`}
                >
                  Ready to verify every session with institutional precision?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Access your faculty, administrative, or student workspace in
                  seconds using your university credentials.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <MagneticAction
                  href="/login"
                  strength={5}
                  className="group inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <span>Sign in to your account</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </MagneticAction>

                <MagneticAction
                  href="#workflow"
                  nativeAnchor
                  strength={4}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-5 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:border-white/30 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  Explore workflow
                </MagneticAction>
              </div>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Minimalist Architectural Footer */}
      <footer className="relative z-10 border-t border-slate-900/10 bg-white dark:border-white/10 dark:bg-[#05060A]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-8 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p className="font-medium text-slate-700 dark:text-slate-300">
            AttendifyAI · Academic Attendance Management
          </p>
          <p>Faculty of Computer Engineering &amp; Sciences</p>
        </div>
      </footer>
    </div>
  );
}
