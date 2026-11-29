'use client';

import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'framer-motion';
import { Camera, ClipboardCheck, ScanFace } from 'lucide-react';
import styles from '../../views/LandingPage.module.css';
import {
  AnimatedCounter,
  MaskedLineReveal,
  STUDIO_EASE,
} from './MotionPrimitives';

const WORKFLOW_STEPS = [
  {
    number: '01',
    icon: Camera,
    title: 'Classroom roll-call capture',
    description:
      'Professors take a quick classroom photo or run individual biometric check-in loops directly from the faculty portal.',
  },
  {
    number: '02',
    icon: ScanFace,
    title: 'Facial recognition audit',
    description:
      'The platform compares captured faces with enrolled student biometric templates, allowing immediate manual review and override.',
  },
  {
    number: '03',
    icon: ClipboardCheck,
    title: 'Official registry & justifications',
    description:
      'Students submit medical or administrative absence justifications online for formal review and approval by the registrar office.',
  },
] as const;

export default function WorkflowSpotlightGrid() {
  const shouldReduceMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start 0.72', 'end 0.56'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 26,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (shouldReduceMotion) return;
    if (latest < 0.36) {
      setActiveIndex(0);
    } else if (latest < 0.72) {
      setActiveIndex(1);
    } else {
      setActiveIndex(2);
    }
  });

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
      {/* Left Sticky Editorial Summary + Live Telemetry Counters */}
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-28">
          <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
            How the system works
          </p>

          <MaskedLineReveal trigger="inView" className="mt-3">
            <h2
              className={`${styles.landingDisplay} text-3xl font-semibold leading-[1.05] tracking-[-0.03em] text-slate-950 dark:text-white sm:text-4xl`}
            >
              End-to-end academic attendance workflow
            </h2>
          </MaskedLineReveal>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.45, delay: 0.1, ease: STUDIO_EASE }}
            className="mt-4 max-w-md text-base leading-relaxed text-slate-600 dark:text-slate-400"
          >
            From camera intake to locked MySQL records, each step preserves human
            oversight and registrar auditability.
          </motion.p>

          {/* Hairline-divided Metric Counters */}
          <div className="mt-10 grid grid-cols-3 border-t border-slate-900/10 pt-6 dark:border-white/10">
            <div className="pr-4">
              <div
                className={`${styles.landingDisplay} text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl`}
              >
                <AnimatedCounter to={512} suffix="-D" />
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Vector space
              </p>
            </div>

            <div className="border-l border-slate-900/10 px-4 dark:border-white/10">
              <div
                className={`${styles.landingDisplay} text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl`}
              >
                <AnimatedCounter to={0.52} decimals={2} />
              </div>
              <p
                className={`${styles.landingMono} mt-1 text-[11px] text-slate-500 dark:text-slate-400`}
              >
                cos threshold
              </p>
            </div>

            <div className="border-l border-slate-900/10 pl-4 dark:border-white/10">
              <div
                className={`${styles.landingDisplay} text-2xl font-bold tracking-tight text-blue-600 dark:text-blue-400 sm:text-3xl`}
              >
                <AnimatedCounter to={1.5} decimals={1} suffix="s" />
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Kiosk cadence
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Open Timeline with Scroll-Drawn Line and Sequential Activation */}
      <div ref={trackRef} className="relative pl-8 sm:pl-12 lg:col-span-7">
        {/* Continuous base hairline track */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-8 left-[7px] top-4 w-[1.5px] bg-slate-900/[0.12] dark:bg-white/[0.12] sm:left-[11px]"
        >
          <motion.div
            style={
              shouldReduceMotion
                ? { scaleY: 1, transformOrigin: 'top center' }
                : { scaleY: smoothProgress, transformOrigin: 'top center' }
            }
            className="h-full w-full bg-blue-600 dark:bg-blue-400"
          />
        </div>

        <div className="divide-y divide-slate-900/10 dark:divide-white/10">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            const isCurrent = shouldReduceMotion || activeIndex === idx;
            const isReached = shouldReduceMotion || activeIndex >= idx;

            return (
              <motion.article
                key={item.number}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18, x: -6 }}
                whileInView={{ opacity: 1, y: 0, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{
                  duration: 0.45,
                  delay: shouldReduceMotion ? 0 : idx * 0.06,
                  ease: STUDIO_EASE,
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className="relative isolate py-8 first:pt-2 last:pb-2"
              >
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-3 inset-y-2 -z-10 rounded-xl bg-gradient-to-r from-blue-500/10 to-transparent"
                  initial={false}
                  animate={{ opacity: !shouldReduceMotion && isCurrent ? 1 : 0 }}
                  transition={{ duration: 0.42, ease: STUDIO_EASE }}
                />
                {/* Node marker on vertical scroll track */}
                <motion.span
                  aria-hidden="true"
                  initial={false}
                  animate={{ scale: !shouldReduceMotion && isCurrent ? 1.22 : 1 }}
                  transition={{ type: 'spring', stiffness: 330, damping: 24 }}
                  className={`absolute -left-[30px] top-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors duration-300 sm:-left-[42px] ${
                    isCurrent
                      ? 'border-blue-600 bg-blue-600 dark:border-blue-400 dark:bg-blue-400'
                      : isReached
                      ? 'border-blue-600 bg-white dark:border-blue-400 dark:bg-[#05060A]'
                      : 'border-slate-300 bg-white dark:border-white/20 dark:bg-[#05060A]'
                  }`}
                />

                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <motion.div
                      initial={false}
                      animate={{ y: !shouldReduceMotion && isCurrent ? -2 : 0 }}
                      transition={{ type: 'spring', stiffness: 330, damping: 24 }}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors duration-300 ${
                        isCurrent
                          ? 'border-blue-600/40 bg-blue-600/10 text-blue-600 dark:border-blue-400/40 dark:bg-blue-400/10 dark:text-blue-400'
                          : 'border-slate-900/10 text-slate-500 dark:border-white/10 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </motion.div>
                    <span
                      className={`${styles.landingMono} text-xs font-medium ${
                        isCurrent
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.number}
                    </span>
                  </div>
                </div>

                <h3
                  className={`${styles.landingDisplay} mt-4 text-xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-2xl`}
                >
                  {item.title}
                </h3>
                <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
                  {item.description}
                </p>
              </motion.article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
