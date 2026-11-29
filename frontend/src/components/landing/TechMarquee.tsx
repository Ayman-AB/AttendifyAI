'use client';

import React from 'react';
import { useReducedMotion } from 'framer-motion';
import styles from '../../views/LandingPage.module.css';

const STACK_ITEMS = [
  { name: 'InsightFace', spec: 'buffalo_l' },
  { name: 'RetinaFace', spec: 'det_10g' },
  { name: 'ArcFace', spec: 'w600k_r50' },
  { name: 'MySQL 8', spec: 'ACID ledger' },
  { name: 'Next.js 16', spec: 'App Router' },
  { name: 'FastAPI', spec: 'ASGI pipeline' },
  { name: 'HttpOnly JWT', spec: 'Role-scoped' },
  { name: 'Cosine Matrix', spec: 'cos >= 0.52' },
];

export default function TechMarquee() {
  const shouldReduceMotion = useReducedMotion();
  const trackItems = shouldReduceMotion ? STACK_ITEMS : [...STACK_ITEMS, ...STACK_ITEMS];

  return (
    <div
      aria-label="Core architecture technologies"
      className={`${styles.landingMarqueeWrap} relative overflow-hidden border-y border-slate-900/10 bg-slate-50/70 py-4 dark:border-white/10 dark:bg-[#090B10]/80`}
    >
      <div
        className={
          shouldReduceMotion
            ? 'mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-4'
            : styles.landingMarqueeTrack
        }
      >
        {trackItems.map((item, idx) => (
          <div
            key={`${item.name}-${idx}`}
            aria-hidden={idx >= STACK_ITEMS.length}
            className="flex shrink-0 items-center gap-3 px-6"
          >
            <span className="h-1 w-1 rounded-full bg-blue-600/70 dark:bg-blue-400/70" />
            <span className="text-sm font-medium tracking-tight text-slate-800 dark:text-slate-200">
              {item.name}
            </span>
            <span
              className={`${styles.landingMono} text-[11px] text-slate-500 dark:text-slate-500`}
            >
              {item.spec}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
