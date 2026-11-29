'use client';

import { useEffect } from 'react';

/**
 * Lightweight Lenis-inspired wheel and anchor smoother scoped strictly to desktop
 * fine-pointer devices and disabled automatically when reduced motion is preferred.
 */
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    if (!isFinePointer || !isDesktop) return;

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId: number | null = null;

    const maxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const clamp = (val: number) => Math.max(0, Math.min(val, maxScroll()));

    const tick = () => {
      currentY += (targetY - currentY) * 0.11;
      if (Math.abs(targetY - currentY) < 0.6) {
        window.scrollTo(0, targetY);
        currentY = targetY;
        rafId = null;
        return;
      }
      window.scrollTo(0, currentY);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      // Only synchronize target if user previously dragged scrollbar or used keys
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
      targetY = clamp(targetY + delta * 0.92);
      e.preventDefault();
      startLoop();
    };

    const onScroll = () => {
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    const onAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute('href');
      if (!hash || hash === '#') return;
      const targetEl = document.querySelector(hash);
      if (!targetEl) return;
      e.preventDefault();
      currentY = window.scrollY;
      const top =
        targetEl.getBoundingClientRect().top + window.scrollY - 72;
      targetY = clamp(top);
      startLoop();
      window.history.replaceState(null, '', hash);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('click', onAnchorClick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onAnchorClick);
    };
  }, [enabled]);
}
