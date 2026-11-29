'use client';

import React from 'react';
import Link from 'next/link';

const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#f9f9f7] text-[#1a1c1b] dark:bg-[#14171a] dark:text-slate-100">
      {/* Minimal Institutional Top Bar */}
      <header className="w-full border-b border-[#e2e2de] bg-white dark:border-[#2c3138] dark:bg-[#1b1f24]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <div className="flex items-baseline gap-2.5">
            <span className="font-serif text-2xl font-semibold tracking-tight text-[#1f3a5f] dark:text-[#d5e3ff]">
              AttendifyAI
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
              Academic Portal
            </span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center rounded bg-[#1f3a5f] px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#152740] dark:bg-[#2d476d] dark:hover:bg-[#1f3a5f]"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Editorial Hero & Three-Step Overview */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-16">
        <div className="mb-16 max-w-2xl">
          <h1 className="mb-4 font-serif text-4xl font-semibold leading-tight tracking-tight text-[#1a1c1b] dark:text-white sm:text-[42px]">
            University attendance verification, recorded seamlessly.
          </h1>
          <p className="text-base leading-relaxed text-[#43474e] dark:text-slate-300">
            AttendifyAI provides academic institutions with automated, accurate classroom
            attendance tracking through facial recognition, absence petition review, and
            official examination standing records.
          </p>
          <div className="mt-8">
            <Link
              href="/login"
              className="inline-flex items-center rounded bg-[#1f3a5f] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#152740] dark:bg-[#2d476d] dark:hover:bg-[#1f3a5f]"
            >
              Sign in to your account
            </Link>
          </div>
        </div>

        {/* Three-Step Institutional Process */}
        <div className="border-t border-[#e2e2de] pt-12 dark:border-[#2c3138]">
          <div className="mb-8 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
            How the system works
          </div>

          <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
            <div>
              <div className="mb-2 font-serif text-2xl font-semibold text-[#7e848a] dark:text-slate-500">
                01
              </div>
              <h2 className="mb-2 text-base font-semibold text-[#1a1c1b] dark:text-white">
                Classroom roll-call capture
              </h2>
              <p className="text-sm leading-relaxed text-[#5a6065] dark:text-slate-400">
                Professors take a quick classroom photo or run individual biometric check-in
                loops directly from the faculty portal.
              </p>
            </div>

            <div>
              <div className="mb-2 font-serif text-2xl font-semibold text-[#7e848a] dark:text-slate-500">
                02
              </div>
              <h2 className="mb-2 text-base font-semibold text-[#1a1c1b] dark:text-white">
                Facial recognition audit
              </h2>
              <p className="text-sm leading-relaxed text-[#5a6065] dark:text-slate-400">
                The platform compares captured faces with enrolled student biometric templates,
                allowing immediate manual review and override.
              </p>
            </div>

            <div>
              <div className="mb-2 font-serif text-2xl font-semibold text-[#7e848a] dark:text-slate-500">
                03
              </div>
              <h2 className="mb-2 text-base font-semibold text-[#1a1c1b] dark:text-white">
                Official registry &amp; justifications
              </h2>
              <p className="text-sm leading-relaxed text-[#5a6065] dark:text-slate-400">
                Students submit medical or administrative absence justifications online for
                formal review and approval by the registrar office.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Minimal Archival Footer */}
      <footer className="w-full border-t border-[#e2e2de] bg-white dark:border-[#2c3138] dark:bg-[#1b1f24]">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-6 py-6 text-xs text-[#5a6065] dark:text-slate-400 sm:flex-row">
          <span>AttendifyAI · Academic Attendance Management</span>
          <span>Faculty of Computer Engineering &amp; Sciences</span>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
