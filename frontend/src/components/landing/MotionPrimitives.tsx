'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useInView, useReducedMotion } from 'framer-motion';

export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Wraps content inside an overflow-hidden mask and reveals it upward
 * purely with transform and opacity at 60fps.
 */
export function MaskedLineReveal({
  children,
  delay = 0,
  className = '',
  as = 'div',
  trigger = 'mount',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: 'div' | 'span';
  trigger?: 'mount' | 'inView';
}) {
  const shouldReduceMotion = useReducedMotion();
  const Inner = as === 'span' ? motion.span : motion.div;
  const Outer = as === 'span' ? 'span' : 'div';

  const motionConfig = shouldReduceMotion
    ? {}
    : trigger === 'inView'
    ? {
        initial: { y: '108%', opacity: 0 },
        whileInView: { y: '0%', opacity: 1 },
        viewport: { once: true, amount: 0.3 },
        transition: { duration: 0.56, delay, ease: STUDIO_EASE },
      }
    : {
        initial: { y: '108%', opacity: 0 },
        animate: { y: '0%', opacity: 1 },
        transition: { duration: 0.58, delay, ease: STUDIO_EASE },
      };

  return (
    <Outer className={`block overflow-hidden ${className}`}>
      <Inner className="block will-change-transform" {...motionConfig}>
        {children}
      </Inner>
    </Outer>
  );
}

/**
 * Animated numerical counter that interpolates on viewport entry via rAF
 * and degrades immediately to the final value under prefers-reduced-motion.
 */
export function AnimatedCounter({
  to,
  decimals = 0,
  prefix = '',
  suffix = '',
  durationMs = 1100,
}: {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [value, setValue] = useState(shouldReduceMotion ? to : 0);

  useEffect(() => {
    if (shouldReduceMotion) {
      setValue(to);
      return;
    }
    if (!inView) return;

    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      // Cubic ease-out curve
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(to * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setValue(to);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView, to, durationMs, shouldReduceMotion]);

  return (
    <span ref={ref}>
      {prefix}
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/**
 * Magnetic link wrapper translating cursor proximity into gentle 60fps transform offset
 * on fine pointers while staying inert on touchscreens or reduced-motion.
 */
export function MagneticAction({
  href,
  children,
  className = '',
  strength = 6,
  nativeAnchor = false,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  strength?: number;
  nativeAnchor?: boolean;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const isTouchRef = useRef(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (shouldReduceMotion || isTouchRef.current) return;
    if (!window.matchMedia('(pointer: fine)').matches) {
      isTouchRef.current = true;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset({
      x: Number((nx * strength * 2).toFixed(2)),
      y: Number((ny * strength * 2).toFixed(2)),
    });
  };

  const reset = () => {
    if (offset.x !== 0 || offset.y !== 0) {
      setOffset({ x: 0, y: 0 });
    }
  };

  const style: React.CSSProperties = shouldReduceMotion
    ? {}
    : {
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
      };

  if (nativeAnchor) {
    return (
      <a
        href={href}
        onMouseMove={handleMouseMove}
        onMouseLeave={reset}
        style={style}
        className={className}
      >
        {children}
      </a>
    );
  }

  return (
    <Link
      href={href}
      onMouseMove={handleMouseMove}
      onMouseLeave={reset}
      style={style}
      className={className}
    >
      {children}
    </Link>
  );
}
