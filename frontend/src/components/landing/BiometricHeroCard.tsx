'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion, useReducedMotion, type MotionValue } from 'framer-motion';
import { bricolageGrotesque, geistMono, geistSans } from './landingFonts';
import { STUDIO_EASE } from './MotionPrimitives';

// ─── Timing constants (ms) — DO NOT CHANGE ───────────────────────────────────
const T_TOT = 7200;
const OFF_MAT = 1200;  // end Capture → start Matching
const OFF_VER = 4400;  // end Matching → Verified
const OFF_REC = 5600;  // end Verified → Recording
const OFF_HLD = 6200;  // end Recording → Hold

// ─── Landmark positions (viewBox 0 0 240 300) ────────────────────────────────
const BASE_PTS: [number, number][] = [
  // Jaw 0–16
  [45,108],[44,129],[47,151],[54,172],[64,193],[78,212],[92,226],[106,237],
  [120,241],[134,237],[148,226],[162,212],[176,193],[186,172],[193,151],[196,129],[195,108],
  // Left brow 17–21
  [58,96],[68,91],[82,89],[96,91],[108,96],
  // Right brow 22–26
  [132,96],[144,91],[158,89],[172,91],[182,96],
  // Nose bridge 27–30
  [120,102],[120,116],[120,134],[120,151],
  // Nose base 31–35
  [107,155],[111,162],[120,165],[129,162],[133,155],
  // Left eye 36–41
  [59,113],[70,107],[86,107],[103,114],[87,120],[71,120],
  // Right eye 42–47
  [137,114],[154,107],[170,107],[181,113],[169,120],[153,120],
  // Outer mouth 48–59
  [92,188],[102,184],[112,181],[120,183],[128,181],[138,184],
  [148,188],[138,194],[129,198],[120,199],[111,198],[102,194],
  // Inner mouth 60–67
  [92,188],[106,188],[120,189],[134,188],[148,188],[134,191],[120,193],[106,191],
  // Forehead anchors 68–70, left to right
  [52,73],[68,45],[91,34],[120,31],[149,34],[172,45],[188,73],
];

// Landmark index groups per facial feature (for visibility cascade)
const FEAT = {
  jaw:   [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,74,73,72,71,70,69,68],
  brows: [17,18,19,20,21,22,23,24,25,26],
  eyes:  [36,37,38,39,40,41,42,43,44,45,46,47],
  nose:  [27,28,29,30,31,32,33,34,35],
  mouth: [48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67],
};

// ─── SVG helpers ──────────────────────────────────────────────────────────────
function pts(coords: [number, number][], indices: number[]): string {
  return indices.map(i => `${coords[i][0]},${coords[i][1]}`).join(' ');
}
function closedPts(coords: [number, number][], indices: number[]): string {
  return [...indices, indices[0]].map(i => `${coords[i][0]},${coords[i][1]}`).join(' ');
}

// Convert the closed Catmull–Rom spline through the jaw and forehead to Béziers.
function faceSilhouette(p: [number, number][]): string {
  const outline = FEAT.jaw.map(i => p[i]);
  const n = outline.length;
  return [
    `M ${outline[0].join(',')}`,
    ...outline.map(([x, y], i) => {
      const [prevX, prevY] = outline[(i + n - 1) % n];
      const [nextX, nextY] = outline[(i + 1) % n];
      const [afterX, afterY] = outline[(i + 2) % n];
      const c1 = [x + (nextX - prevX) / 6, y + (nextY - prevY) / 6];
      const c2 = [nextX - (afterX - x) / 6, nextY - (afterY - y) / 6];
      return `C ${c1.join(',')} ${c2.join(',')} ${nextX},${nextY}`;
    }),
    'Z',
  ].join(' ');
}

// kNN mesh: k nearest neighbours within maxD px per point
function knnEdges(pts_: [number, number][], k: number, maxD: number): [number, number][] {
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  for (let i = 0; i < pts_.length; i++) {
    const dists: [number, number][] = [];
    for (let j = 0; j < pts_.length; j++) {
      if (j === i) continue;
      const dx = pts_[i][0] - pts_[j][0];
      const dy = pts_[i][1] - pts_[j][1];
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= maxD) dists.push([d, j]);
    }
    dists.sort((a, b) => a[0] - b[0]);
    for (const [, j] of dists.slice(0, k)) {
      const key = `${Math.min(i, j)}-${Math.max(i, j)}`;
      if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
    }
  }
  return edges;
}

// Face variant (shape shift per cycle)
function variant(p: [number, number][], v: number): [number, number][] {
  return p.map(([x, y]) => {
    const dx = x - 120;
    if (v === 1) return [120 + dx * 0.90, y + (y > 160 ? 4 : 0)] as [number, number];
    if (v === 2) return [120 + dx * (y > 150 ? 1.08 : 1.02), y - (y > 200 ? 4 : 0)] as [number, number];
    return [x, y] as [number, number];
  });
}

// 32 embedding bars with fixed seed
const BARS = Array.from({ length: 32 }, (_, i) => 0.15 + (((i * 2654435761) >>> 0) % 1000) / 1000 * 0.80);

// ─── Step copy ────────────────────────────────────────────────────────────────
const STEPS = [
  { label: 'Capture',  desc: 'HD frame or batch image intake',    done: '1 face detected'      },
  { label: 'Matching', desc: '512-D embedding · buffalo_l',       done: 'Match 0.58 ≥ 0.52'   },
  { label: 'Ledger',   desc: 'Attendance lock · audit trail',     done: 'Attendance recorded'  },
];
const BADGE = ['Capturing', 'Matching', 'Verified', 'Recorded', 'Recorded'];
const SCAN_BLUE = '#79BFFF';
const PHASE_ACCENTS = [SCAN_BLUE, '#67E8F9', '#34D399', '#A5B4FC', '#34D399'];
const phaseTransition = { duration: 0.36, ease: STUDIO_EASE };
const fDisplay = 'var(--font-display)';
const fSans = 'var(--font-body)';
const fMono = 'var(--font-mono)';
const fontClasses = `${bricolageGrotesque.variable} ${geistSans.variable} ${geistMono.variable}`;
const fontVariables = {
  '--font-display': 'var(--font-landing-display)',
  '--font-body': 'var(--font-landing-sans)',
  '--font-mono': 'var(--font-landing-mono)',
  fontVariantNumeric: 'tabular-nums',
} as React.CSSProperties;
const reticle = ['36,10 12,10 12,34', '204,10 228,10 228,34', '12,266 12,290 36,290', '228,266 228,290 204,290'];
const landmarkStyle = { filter: 'drop-shadow(0 0 1px currentColor)' };
const cardClass = `relative w-full overflow-hidden rounded-2xl border border-slate-400/15 bg-[#0C1321] ${fontClasses}`;
const cardSurface = {
  backgroundImage: 'radial-gradient(ellipse at 14% 0%, #1B3552 0%, transparent 56%), linear-gradient(155deg, #111D2E, #0B1220 64%, #0E1B24)',
  boxShadow: '0 24px 60px rgba(4, 9, 18, 0.45), inset 0 1px 0 rgba(167, 210, 255, 0.15)',
};
const scanClass = 'relative isolate mx-3 mt-3 flex flex-col gap-3 overflow-hidden rounded-xl border border-slate-400/15 px-3 pb-3 pt-9 min-[480px]:flex-row min-[480px]:items-center';
const scanSurface = { background: 'radial-gradient(ellipse at 24% 42%, #122D49, #0B1424 73%)' };
const headerTitleStyle = { fontFamily: fDisplay, fontSize: 17, fontWeight: 600, lineHeight: '22px', letterSpacing: '-0.02em', color: '#F1F5F9' };
const faceClass = 'mx-auto aspect-[4/5] w-full max-w-[240px] shrink-0 min-[480px]:w-[45%] min-[480px]:max-w-none';
const lineClass = 'line relative my-[6px] w-0.5 flex-1 overflow-hidden bg-slate-500/30 after:absolute after:inset-0 after:origin-top after:[transform:scaleY(var(--p,0))] after:bg-[linear-gradient(to_bottom,#0EA5E9,#34D399)] after:content-[""]';
const stepStyle = { display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', columnGap: 16, paddingBottom: 12 };
const stepTitleStyle = { fontFamily: fSans, fontSize: 15, fontWeight: 600, color: '#CBD5E1', marginBottom: 4, lineHeight: '18px' };
const stepDescStyle = { fontFamily: fSans, fontSize: 13, fontWeight: 400, opacity: 0.65, lineHeight: '16px', display: 'block' };

function FaceContours({ eyeLeft, eyeRight }: { eyeLeft: number; eyeRight: number }) {
  return (
    <g fill="none" strokeWidth="0.65" strokeLinecap="round">
      <path d="M52 79 Q120 47 188 79 M47 96 Q120 66 193 96 M62 57 Q120 38 178 57
        M78 44 Q65 62 65 94 M98 35 Q86 54 85 89 M142 35 Q154 54 155 89 M162 44 Q175 62 175 94
        M120 32 V81 M48 130 Q71 146 98 137 M192 130 Q169 146 142 137
        M51 151 Q74 165 101 152 M189 151 Q166 165 139 152
        M60 173 Q79 180 96 168 M180 173 Q161 180 144 168
        M70 199 Q83 208 99 207 M170 199 Q157 208 141 207
        M93 219 Q120 230 147 219 M103 209 Q120 216 137 209
        M111 122 Q107 137 108 150 M129 122 Q133 137 132 150" />
      {[eyeLeft, eyeRight].map(x => <circle key={x} cx={x} cy="113.5" r="5" strokeWidth="1.1" />)}
    </g>
  );
}

function stepDescription(index: number, done: boolean) {
  if (index !== 1) return done ? STEPS[index].done : STEPS[index].desc;
  const mono = { fontFamily: fMono, fontSize: 12 };
  return done
    ? <>Match <span style={mono}>0.58 ≥ 0.52</span></>
    : <><span style={mono}>512-D</span> embedding · <span style={mono}>buffalo_l</span></>;
}

// ─── Utils ────────────────────────────────────────────────────────────────────
type SS = 0 | 1 | 2;
const c01  = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const eo3  = (t: number) => 1 - (1 - t) ** 3;

// Feature visibility progress [0–1] from phase + progress values
function featOp(name: keyof typeof FEAT, ph: number, capP: number, matP: number): number {
  if (ph >= 2) return 1;
  if (ph === 0) return name === 'jaw' ? eo3(capP) : 0;
  // ph === 1
  switch (name) {
    case 'jaw':   return 1;
    case 'brows': return c01(matP / 0.25);
    case 'eyes':  return c01((matP - 0.20) / 0.20);
    case 'nose':  return c01((matP - 0.40) / 0.20);
    case 'mouth': return c01((matP - 0.60) / 0.20);
  }
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function BiometricHeroCard({ parallaxY }: { parallaxY?: MotionValue<number> }) {
  const rm = useReducedMotion();

  // ── Coarse React state (phase transitions, ~8× per 7.2 s cycle) ───────────
  const [phase,   setPhase]   = useState<number>(rm ? 4 : 0);
  const [faceV,   setFaceV]   = useState<number>(0);
  const [sStates, setSStates] = useState<[SS, SS, SS]>(rm ? [2, 2, 2] : [1, 0, 0]);
  const [tilt,    setTilt]    = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const fp      = useMemo(() => variant(BASE_PTS, faceV), [faceV]);
  const fpath   = useMemo(() => faceSilhouette(fp), [fp]);
  const mesh    = useMemo(() => knnEdges(fp, 2, 36), [fp]);

  // ── SVG feature refs ─────────────────────────────────────────────────────
  const refJaw    = useRef<SVGPathElement | null>(null);
  const refFClip  = useRef<SVGPathElement | null>(null);
  const refBrowL  = useRef<SVGPolylineElement | null>(null);
  const refBrowR  = useRef<SVGPolylineElement | null>(null);
  const refEyeL   = useRef<SVGPolylineElement | null>(null);
  const refEyeR   = useRef<SVGPolylineElement | null>(null);
  const refNoseB  = useRef<SVGPolylineElement | null>(null);  // bridge
  const refNoseN  = useRef<SVGPolylineElement | null>(null);  // nostril base
  const refMouthO = useRef<SVGPolylineElement | null>(null);
  const refMouthI = useRef<SVGPolylineElement | null>(null);
  const refMesh   = useRef<SVGGElement | null>(null);
  const lmRefs    = useRef<(SVGCircleElement | null)[]>(Array(BASE_PTS.length).fill(null));
  const retRefs   = useRef<(SVGPolylineElement | null)[]>(Array(4).fill(null));
  const refLaser  = useRef<SVGGElement | null>(null);
  const refFlash  = useRef<SVGRectElement | null>(null);

  // ── UI refs (per-frame DOM updates) ──────────────────────────────────────
  const refScore      = useRef<HTMLSpanElement | null>(null);
  const refBarFill    = useRef<HTMLDivElement | null>(null);
  const refBarGlow    = useRef<HTMLDivElement | null>(null);
  const refMatchBadge = useRef<HTMLDivElement | null>(null);
  const stepCardRefs  = useRef<(HTMLDivElement | null)[]>(Array(3).fill(null));
  const stepIconRefs  = useRef<(HTMLDivElement | null)[]>(Array(3).fill(null));
  const stepProgRefs  = useRef<(HTMLDivElement | null)[]>(Array(3).fill(null));
  const connRefs      = useRef<(HTMLDivElement | null)[]>(Array(2).fill(null));
  const barRefs       = useRef<(HTMLDivElement | null)[]>(Array(32).fill(null));
  const cardRef       = useRef<HTMLDivElement | null>(null);

  // Update SVG paths when face variant changes
  useEffect(() => {
    refJaw.current?.setAttribute('d', fpath);
    refFClip.current?.setAttribute('d', fpath);
  }, [fpath]);

  // Font debug (once)
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (cancelled) return;
      const selectors = {
        titre: '[data-pipeline-title]',
        étape: '.step .card > div',
        description: '.step .card > span',
        mono: '[data-pipeline-score]',
      };
      const fonts = Object.fromEntries(Object.entries(selectors).map(([label, selector]) => {
        const element = cardRef.current?.querySelector(selector);
        if (!element) return [label, null];
        const { fontFamily, fontWeight, fontSize } = getComputedStyle(element);
        const family = fontFamily.split(',')[0].trim();
        const sample = element.textContent ?? '';
        const face = [...document.fonts].some(font =>
          font.family.replace(/["']/g, '') === family.replace(/["']/g, '') && font.status === 'loaded'
        );
        return [label, { fontFamily, loaded: face && document.fonts.check(`${fontWeight} ${fontSize} ${family}`, sample) }];
      }));
      console.log('[Verification pipeline] Polices', fonts);
    });
    return () => { cancelled = true; };
  }, [rm]);

  // ── Main rAF loop ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (rm) return;

    const t0 = performance.now();
    let prevPh = -1;
    let prevSS: [SS, SS, SS] = [1, 0, 0];
    let cycles = 0;
    let raf = 0;

    const CYN = SCAN_BLUE;
    const EMR = '#34D399';

    function tick(now: number) {
      const e = (now - t0) % T_TOT;

      // Phase
      let ph: number;
      if      (e < OFF_MAT) ph = 0;
      else if (e < OFF_VER) ph = 1;
      else if (e < OFF_REC) ph = 2;
      else if (e < OFF_HLD) ph = 3;
      else                   ph = 4;

      const capP = c01(e / OFF_MAT);
      const matP = c01((e - OFF_MAT) / (OFF_VER - OFF_MAT));
      const ledP = c01((e - OFF_REC) / (OFF_HLD - OFF_REC));
      const col  = ph >= 2 ? EMR : CYN;

      // Step states
      const ss0: SS = e < OFF_MAT ? 1 : 2;
      const ss1: SS = e < OFF_MAT ? 0 : e < OFF_REC ? 1 : 2;
      const ss2: SS = e < OFF_REC ? 0 : e < OFF_HLD ? 1 : 2;
      const newSS: [SS, SS, SS] = [ss0, ss1, ss2];

      // Phase change
      if (ph !== prevPh) {
        setPhase(ph);
        if (ph === 0 && prevPh > 0) { cycles++; setFaceV(cycles % 3); }
        prevPh = ph;
      }

      // Step state change
      if (newSS[0] !== prevSS[0] || newSS[1] !== prevSS[1] || newSS[2] !== prevSS[2]) {
        setSStates(newSS);
        prevSS = newSS;
        newSS.forEach((st, i) => {
          const card = stepCardRefs.current[i];
          const icon = stepIconRefs.current[i];
          if (card) {
            card.style.borderColor = st === 2 ? 'rgba(52,211,153,0.4)' : st === 1 ? 'rgba(94,234,212,0.3)' : 'rgba(255,255,255,0.06)';
            card.style.background  = st === 2 ? 'rgba(52,211,153,0.03)' : 'rgba(255,255,255,0.015)';
          }
          if (icon) {
            icon.style.background   = st === 2 ? '#0F2A26' : st === 1 ? '#10252A' : '#121720';
            icon.style.borderColor  = st === 2 ? 'rgba(52,211,153,0.5)'  : st === 1 ? 'rgba(94,234,212,0.4)' : 'rgba(255,255,255,0.1)';
            icon.style.color        = st === 2 ? EMR : st === 1 ? CYN : '#6B7280';
          }
        });
      }

      // ── Feature opacities ─────────────────────────────────────────────
      const fOps = {
        jaw:   featOp('jaw',   ph, capP, matP),
        brows: featOp('brows', ph, capP, matP),
        eyes:  featOp('eyes',  ph, capP, matP),
        nose:  featOp('nose',  ph, capP, matP),
        mouth: featOp('mouth', ph, capP, matP),
      };
      const setFeat = (el: SVGElement | null, op: number) => {
        if (!el) return;
        el.style.opacity = String(op * 0.9);
        el.style.stroke  = col;
      };
      setFeat(refJaw.current,    fOps.jaw);
      setFeat(refBrowL.current,  fOps.brows);
      setFeat(refBrowR.current,  fOps.brows);
      setFeat(refEyeL.current,   fOps.eyes);
      setFeat(refEyeR.current,   fOps.eyes);
      setFeat(refNoseB.current,  fOps.nose);
      setFeat(refNoseN.current,  fOps.nose);
      setFeat(refMouthO.current, fOps.mouth);
      setFeat(refMouthI.current, fOps.mouth);
      if (refMesh.current) {
        const meshOp = ph >= 2 ? 0.25 : ph < 1 ? 0 : c01((matP - 0.75) / 0.25) * 0.25;
        refMesh.current.style.opacity = String(meshOp);
        refMesh.current.style.stroke  = col;
      }

      // ── Landmark dots (shown for visible features) ────────────────────
      const lmOp: number[] = Array(BASE_PTS.length).fill(0);
      (Object.keys(FEAT) as (keyof typeof FEAT)[]).forEach(k => {
        FEAT[k].forEach(i => { lmOp[i] = fOps[k]; });
      });
      lmRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.opacity = String(lmOp[i]);
        el.style.color = col;
        el.setAttribute('fill', col);
      });

      // ── Reticle corners ───────────────────────────────────────────────
      const retOp = ph >= 1 ? 1 : eo3(c01(capP * 2));
      retRefs.current.forEach((el, ci) => {
        if (!el) return;
        el.style.opacity = String(retOp);
        el.style.stroke  = col;
        const snap = ph >= 1 ? 0 : -4 + c01((capP - 0.5) * 2) * 4;
        const dx = ci === 1 || ci === 3 ? -snap : snap;
        const dy = ci >= 2 ? -snap : snap;
        el.setAttribute('transform', `translate(${dx},${dy})`);
      });

      // ── Camera flash ──────────────────────────────────────────────────
      if (refFlash.current) {
        const fop = ph === 0 && capP > 0.6 && capP < 0.8
          ? Math.sin(((capP - 0.6) / 0.2) * Math.PI) * 0.28 : 0;
        refFlash.current.style.opacity = String(fop);
      }

      // ── Laser ─────────────────────────────────────────────────────────
      if (refLaser.current) {
        refLaser.current.style.opacity = ph === 1 ? '1' : '0';
        if (ph === 1) {
          const ly = lerp(16, 262, eo3(matP));
          const r  = refLaser.current.querySelector('rect:not(.lg)') as SVGRectElement | null;
          const g  = refLaser.current.querySelector('.lg')  as SVGRectElement | null;
          r?.setAttribute('y', String(ly));
          g?.setAttribute('y', String(ly - 7));
        }
      }

      // ── Score ─────────────────────────────────────────────────────────
      if (refScore.current) {
        const s = ph >= 2 ? 0.58 : ph < 1 ? 0 : lerp(0, 0.58, matP);
        refScore.current.textContent = s.toFixed(2);
        refScore.current.style.color = ph >= 2 ? EMR : '#94A3B8';
      }

      // ── Similarity bar ────────────────────────────────────────────────
      const bScale = ph >= 2 ? 0.58 : ph < 1 ? 0 : matP * 0.58;
      if (refBarFill.current) {
        refBarFill.current.style.transform  = `scaleX(${bScale})`;
        refBarFill.current.style.background = ph >= 2
          ? 'linear-gradient(90deg,#34D399,#6EE7B7)'
          : 'linear-gradient(90deg,#0EA5E9,#5EEAD4)';
      }
      if (refBarGlow.current) {
        refBarGlow.current.style.left    = `${bScale * 100}%`;
        refBarGlow.current.style.opacity = ph >= 2 ? '0' : ph < 1 ? '0' : String(0.5 + Math.sin(e / 180) * 0.3);
      }

      // ── Match badge ───────────────────────────────────────────────────
      if (refMatchBadge.current) {
        refMatchBadge.current.style.opacity   = ph >= 2 ? '1' : '0';
        refMatchBadge.current.style.transform = ph >= 2 ? 'scale(1)' : 'scale(0.8) translateY(-6px)';
      }

      // ── Connector fills ───────────────────────────────────────────────
      connRefs.current.forEach((el, i) => {
        if (!el) return;
        const p = i === 0
          ? (ph >= 1 ? c01((e - OFF_MAT) / 400) : 0)
          : (ph >= 3 ? c01((e - OFF_REC) / 300) : 0);
        el.style.setProperty('--p', String(p));
      });

      // ── Step progress bars ────────────────────────────────────────────
      const sp = [
        ph === 0 ? eo3(capP) : ph > 0 ? 1 : 0,
        ph === 1 ? eo3(matP) : ph > 1 ? 1 : 0,
        ph === 3 ? eo3(ledP) : ph > 3 ? 1 : 0,
      ];
      stepProgRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.opacity = newSS[i] === 1 ? '1' : '0';
        el.style.transform  = `scaleX(${sp[i]})`;
        el.style.background = ph >= 2 ? EMR : '#0EA5E9';
      });

      // ── 32-bar embedding visualiser ───────────────────────────────────
      barRefs.current.forEach((el, i) => {
        if (!el) return;
        if (ph === 1) {
          const jitter = Math.sin(e / 300 + i * 0.73) * 0.08 * (1 - matP);
          el.style.height  = `${Math.max(5, Math.min(95, (BARS[i] + jitter) * 100))}%`;
          el.style.opacity = String(0.4 + matP * 0.5);
        } else if (ph >= 2) {
          el.style.height  = `${BARS[i] * 100}%`;
          el.style.opacity = '0.75';
        } else {
          el.style.height  = '18%';
          el.style.opacity = '0.2';
        }
      });

      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rm]);

  // ── Mouse tilt ────────────────────────────────────────────────────────────
  const handleMouseMove = useCallback((ev: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const r  = cardRef.current.getBoundingClientRect();
    const rx = -((ev.clientY - r.top  - r.height / 2) / (r.height / 2)) * 5;
    const ry =  ((ev.clientX - r.left - r.width  / 2) / (r.width  / 2)) * 5;
    setTilt({ rx, ry });
  }, []);
  const handleMouseLeave = useCallback(() => setTilt({ rx: 0, ry: 0 }), []);

  // ── Reduced motion → static ───────────────────────────────────────────────
  if (rm) {
    const sfp = variant(BASE_PTS, 0);
    return <StaticCard facePts={sfp} cardRef={cardRef} />;
  }

  const isVer = phase >= 2;
  const accent = PHASE_ACCENTS[phase];
  const CYN   = SCAN_BLUE;
  const EMR   = '#34D399';

  return (
    <motion.div
      className="relative w-full"
      style={{ perspective: 1200, y: parallaxY }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        ref={cardRef}
        className={cardClass}
        style={{
          ...fontVariables,
          ...cardSurface,
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'transform 0.15s ease-out',
        }}
      >
        <motion.div aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 h-px"
          style={{ background: 'linear-gradient(90deg, transparent, currentColor, transparent)' }}
          initial={false} animate={{ color: accent }} transition={phaseTransition} />

        {/* ── Header ───────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
          <span data-pipeline-title style={headerTitleStyle}>
            Verification pipeline
          </span>
          <span className="inline-flex min-w-[88px] items-center justify-center gap-1.5 overflow-hidden rounded-full border border-white/15 bg-slate-950/35 px-2.5 py-1"
            style={{ fontSize: 11, fontFamily: fSans, color: '#E2E8F0' }}>
            <motion.span aria-hidden="true" key={`dot-${phase}`} className="h-1.5 w-1.5 rounded-full"
              style={{ background: accent, boxShadow: `0 0 9px ${accent}` }}
              initial={{ scale: 0.55 }} animate={{ scale: [0.55, 1.45, 1] }} transition={phaseTransition} />
            <motion.span key={BADGE[phase]} initial={{ opacity: 0.45, y: 4 }}
              animate={{ opacity: 1, y: 0 }} transition={phaseTransition}>
              {BADGE[phase]}
            </motion.span>
          </span>
        </div>

        {/* ── Scan zone: 2-col layout (face left | data right) ─────────────── */}
        <div className={scanClass} style={scanSurface}>
          <motion.div aria-hidden="true" key={phase}
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background: `radial-gradient(ellipse at ${phase < 2 ? '25% 48%' : '78% 52%'}, ${accent}, transparent 72%)`,
            }}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: [0, phase === 2 ? 0.25 : 0.16, 0.06], scale: 1 }}
            transition={{ ...phaseTransition, duration: 0.55 }}
          />

          {/* ── Left col: face SVG ─────────────────────────────────────────── */}
          <div className={faceClass}>
            <svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMid meet"
              style={{ width: '100%', height: '100%', display: 'block' }}>
              <defs>
                <radialGradient id="bgG" cx="50%" cy="44%" r="38%">
                  <stop offset="0%"   stopColor="#0F3460" stopOpacity="0.75" />
                  <stop offset="100%" stopColor="#06080F" stopOpacity="0" />
                </radialGradient>
                <pattern id="bgD" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
                  <circle cx="8" cy="8" r="0.6" fill="white" fillOpacity="0.07" />
                </pattern>
                <linearGradient id="lsG" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%"   stopColor={CYN} stopOpacity="0" />
                  <stop offset="40%"  stopColor={CYN} stopOpacity="0.85" />
                  <stop offset="60%"  stopColor="#BAE6FD" stopOpacity="1" />
                  <stop offset="100%" stopColor={CYN} stopOpacity="0" />
                </linearGradient>
                <linearGradient id="lsGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%"   stopColor={CYN} stopOpacity="0" />
                  <stop offset="50%"  stopColor={CYN} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={CYN} stopOpacity="0" />
                </linearGradient>
                <clipPath id="fClip">
                  <path ref={refFClip} d={fpath} />
                </clipPath>
              </defs>

              {/* Background */}
              <rect x="0" y="0" width="240" height="300" fill="url(#bgD)" />
              <ellipse cx="120" cy="135" rx="112" ry="129" fill="url(#bgG)" />

              {/* kNN Mesh (opacity=0 until phase 1 @80% progress) */}
              <g ref={refMesh} style={{ opacity: 0, stroke: CYN }}>
                <FaceContours eyeLeft={fp[38][0] - 6} eyeRight={fp[43][0] + 6} />
                {mesh.map(([a, b], i) => (
                  <line key={i}
                    x1={fp[a][0]} y1={fp[a][1]}
                    x2={fp[b][0]} y2={fp[b][1]}
                    strokeWidth="0.5" fill="none"
                  />
                ))}
              </g>

              {/* Face silhouette (closed, smooth) */}
              <path ref={refJaw} d={fpath} fill="none"
                stroke={CYN} strokeWidth="1.4" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />

              {/* Left brow (open) */}
              <polyline ref={refBrowL} points={pts(fp, [17,18,19,20,21])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />
              {/* Right brow (open) */}
              <polyline ref={refBrowR} points={pts(fp, [22,23,24,25,26])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />

              {/* Left eye (closed loop) */}
              <polyline ref={refEyeL} points={closedPts(fp, [36,37,38,39,40,41])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />
              {/* Right eye (closed loop) */}
              <polyline ref={refEyeR} points={closedPts(fp, [42,43,44,45,46,47])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />

              {/* Nose bridge (open) */}
              <polyline ref={refNoseB} points={pts(fp, [27,28,29,30])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />
              {/* Nose base (open) */}
              <polyline ref={refNoseN} points={pts(fp, [31,32,33,34,35])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />

              {/* Outer mouth (closed loop) */}
              <polyline ref={refMouthO} points={closedPts(fp, [48,49,50,51,52,53,54,55,56,57,58,59])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />
              {/* Inner mouth (closed loop) */}
              <polyline ref={refMouthI} points={closedPts(fp, [60,61,62,63,64,65,66,67])}
                fill="none" stroke={CYN} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: 0, transition: 'stroke 0.5s' }} />

              {/* Landmark vertex dots r=1.6 (small, no big halo) */}
              {fp.map(([x, y], i) => (
                <circle key={i}
                  ref={(el) => { lmRefs.current[i] = el; }}
                  cx={x} cy={y} r={1.6} fill={CYN}
                  style={{ ...landmarkStyle, color: CYN, opacity: 0, transition: 'fill 0.5s' }}
                />
              ))}

              {reticle.map((points, i) => (
                <polyline key={points} ref={el => { retRefs.current[i] = el; }}
                  points={points} fill="none" stroke={CYN} strokeWidth="2" strokeLinecap="round"
                  style={{ opacity: 0, transition: 'stroke 0.5s' }} />
              ))}

              {/* Laser sweep (clipped to face silhouette) */}
              <g ref={refLaser} clipPath="url(#fClip)" style={{ opacity: 0 }}>
                <rect className="lg" x="20" y="120" width="200" height="14" rx="4" fill="url(#lsGlow)" />
                <rect           x="20" y="126" width="200" height="2"  rx="1" fill="url(#lsG)"    />
              </g>

              {/* Camera flash */}
              <rect ref={refFlash} x="0" y="0" width="240" height="300" fill="white" style={{ opacity: 0 }} />

              {/* Match pulse ring */}
              {isVer && (
                <motion.ellipse cx="120" cy="135" rx="82" ry="110" fill="none" stroke={EMR} strokeWidth="1"
                  initial={{ opacity: 0.45, scale: 0.94 }}
                  animate={{ opacity: 0, scale: 1.08 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
              )}
            </svg>

            {/* Match badge — inside face column, top-left 12px, never overflows */}
            <div ref={refMatchBadge}
              style={{
                position: 'absolute', top: 12, left: 12,
                display: 'inline-flex', alignItems: 'center', gap: 4,
                borderRadius: 20, padding: '3px 8px',
                fontFamily: fSans, fontSize: 10, fontWeight: 600,
                color: EMR,
                background: 'rgba(52,211,153,0.12)',
                border: '1px solid rgba(52,211,153,0.4)',
                opacity: 0,
                transform: 'scale(0.8) translateY(-6px)',
                transition: 'opacity 0.3s ease, transform 0.3s ease',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
              }}
            >✓ Match</div>
          </div>

          {/* ── Right col: data panel ─────────────────────────────────────── */}
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 rounded-lg border border-white/10 bg-slate-950/25 p-3 min-[480px]:self-stretch">

            {/* Cos score — big tabular number */}
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
                <span ref={refScore} data-pipeline-score
                  style={{
                    fontFamily: fMono,
                    fontSize: 30,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#94A3B8',
                    letterSpacing: '-0.02em',
                    lineHeight: 1,
                    transition: 'color 0.3s',
                  }}
                >0.00</span>
                <span style={{ fontFamily: fMono, fontSize: 12, color: '#94A3B8' }}>&thinsp;/ 0.52</span>
              </div>
              <div style={{ fontFamily: fSans, fontSize: 11, color: '#94A3B8', marginTop: 3 }}>cosine similarity</div>
            </div>

            {/* Similarity bar (single instance — no duplicate below) */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontFamily: fSans, fontSize: 11, color: '#A8B5C8' }}>Similarity</span>
                <span style={{ fontFamily: fMono, fontSize: 12, color: '#94A3B8' }}>thr 0.52</span>
              </div>
              <div style={{ position: 'relative', height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                <div ref={refBarFill} style={{
                  position: 'absolute', inset: 0, transformOrigin: 'left',
                  transform: 'scaleX(0)', borderRadius: 3,
                  background: 'linear-gradient(90deg,#0EA5E9,#5EEAD4)',
                  transition: 'background 0.5s',
                }} />
                {/* Threshold marker */}
                <div style={{ position: 'absolute', top: 0, bottom: 0, width: 1, background: '#E2E8F0', left: '52%' }} />
                {/* Moving glow at bar tip */}
                <div ref={refBarGlow} style={{
                  position: 'absolute', top: '50%',
                  width: 8, height: 8, borderRadius: '50%',
                  background: CYN, filter: 'blur(3px)', opacity: 0,
                  transform: 'translateX(-50%) translateY(-50%)',
                  transition: 'left 0.05s linear',
                }} />
              </div>
            </div>

            {/* 32-bar embedding visualiser */}
            <div>
              <div style={{ fontFamily: fSans, fontSize: 12, color: '#94A3B8', marginBottom: 5 }}><span style={{ fontFamily: fMono }}>512-D</span> embedding</div>
              <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 34 }}>
                {BARS.map((_, i) => (
                  <div key={i}
                    ref={(el) => { barRefs.current[i] = el; }}
                    style={{
                      flex: 1, height: '18%',
                      background: `linear-gradient(to top, ${CYN}, rgba(94,234,212,0.25))`,
                      borderRadius: 1, opacity: 0.2,
                      transition: 'background 0.5s',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Model pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {(['buffalo_l', 'det_10g'] as const).map(p => (
                <span key={p} style={{
                  fontFamily: fMono, fontSize: 12,
                  color: 'rgba(94,234,212,0.72)',
                  background: 'rgba(94,234,212,0.07)',
                  border: '1px solid rgba(94,234,212,0.18)',
                  borderRadius: 4, padding: '2px 6px',
                }}>{p}</span>
              ))}
            </div>
          </div>
        </div>{/* end scan zone */}

        {/* ── Pipeline steps ────────────────────────────────────────────────── */}
        <ul style={{ listStyle: 'none', padding: '10px 12px 6px', margin: 0 }}>
          {STEPS.map((step, i) => (
            <li key={step.label} className="step" style={stepStyle}>

              {/* Rail: icon node + connector line */}
              <div className="rail flex flex-col items-center" style={{ marginBottom: i < 2 ? -12 : 0 }}>
                {/* Icon */}
                <div className="icon" ref={(el) => { stepIconRefs.current[i] = el; }}
                  style={{
                    width: 40, height: 40, flexShrink: 0,
                    borderRadius: '50%', border: i === 0 ? '1px solid rgba(94,234,212,0.4)' : '1px solid rgba(255,255,255,0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: i === 0 ? '#10252A' : '#121720', color: i === 0 ? CYN : '#94A3B8',
                    transition: 'background 0.3s, border-color 0.3s, color 0.3s',
                  }}
                >
                  <motion.span key={sStates[i]} style={{ fontFamily: fSans, fontSize: 12, fontWeight: 600 }}
                    initial={{ opacity: 0.3, scale: 0.72 }}
                    animate={{ opacity: 1, scale: sStates[i] === 2 ? [0.72, 1.18, 1] : 1 }}
                    transition={phaseTransition}>
                    {sStates[i] === 2 ? '✓' : `0${i + 1}`}
                  </motion.span>
                </div>
                {/* Connector line (not on last step) */}
                {i < 2 && (
                  <div className={lineClass} ref={el => { connRefs.current[i] = el; }} />
                )}
              </div>

              {/* Step card — fixed height 72px */}
              <div className="card" ref={(el) => { stepCardRefs.current[i] = el; }}
                style={{
                  height: 72, padding: '12px 16px', boxSizing: 'border-box',
                  borderRadius: 10, border: i === 0 ? '1px solid rgba(94,234,212,0.3)' : '1px solid rgba(255,255,255,0.06)',
                  background: 'rgba(255,255,255,0.015)',
                  position: 'relative', overflow: 'hidden',
                  alignSelf: 'start',
                  transition: 'border-color 0.3s, background 0.3s',
                }}
              >
                {sStates[i] !== 0 && (
                  <motion.div aria-hidden="true" key={sStates[i]} className="pointer-events-none absolute inset-0"
                    style={{
                      background: `linear-gradient(110deg, transparent 28%, ${sStates[i] === 2 ? '#34D39929' : '#79BFFF24'} 50%, transparent 72%)`,
                    }}
                    initial={{ x: '-100%', opacity: 0 }}
                    animate={{ x: '100%', opacity: [0, 1, 0] }}
                    transition={{ ...phaseTransition, duration: 0.52 }} />
                )}
                <div style={stepTitleStyle}>
                  {step.label}
                </div>
                <motion.span key={sStates[i] === 2 ? 'result' : 'description'}
                  style={{ ...stepDescStyle, color: sStates[i] === 2 ? EMR : '#F1F5F9' }}
                  initial={{ opacity: 0.25, y: 4 }} animate={{ opacity: 0.85, y: 0 }}
                  transition={phaseTransition}>
                  {stepDescription(i, sStates[i] === 2)}
                </motion.span>
                {/* Progress bar at bottom (2px, no grosse ligne verte) */}
                <div ref={(el) => { stepProgRefs.current[i] = el; }}
                  style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, height: 2,
                    transformOrigin: 'left', transform: 'scaleX(0)', opacity: i === 0 ? 1 : 0,
                    background: '#0EA5E9', transition: 'background 0.5s',
                  }}
                />
              </div>
            </li>
          ))}
        </ul>

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        <div className="px-4 py-2 border-t border-white/[0.05] flex items-center justify-between">
          <span style={{ fontFamily: fSans, fontSize: 10, color: 'rgba(255,255,255,0.18)' }}>AES-256 · FIPS 140-2</span>
          <span className="inline-flex items-center gap-1.5" style={{ fontFamily: fSans, fontSize: 10, color: 'rgba(52,211,153,0.6)' }}>
            <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Static card for prefers-reduced-motion ───────────────────────────────────
function StaticCard({ facePts: fp, cardRef }: {
  facePts: [number, number][];
  cardRef: React.Ref<HTMLDivElement>;
}) {
  const fpath = faceSilhouette(fp);
  const E = '#34D399';
  const mesh = knnEdges(fp, 2, 36);

  return (
    <div ref={cardRef} className={cardClass} style={{ ...fontVariables, ...cardSurface }}>
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-400/25 to-transparent pointer-events-none" />
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
        <span data-pipeline-title style={headerTitleStyle}>Verification pipeline</span>
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border border-white/[0.1] bg-white/[0.04]"
          style={{ fontSize: 11, fontFamily: fSans, color: '#CBD5E1' }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: E }} />
          Recorded
        </span>
      </div>
      {/* Scan zone */}
      <div className={scanClass} style={scanSurface}>
        {/* Face */}
        <div className={faceClass}>
          <svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              <radialGradient id="bgGS" cx="50%" cy="44%" r="38%">
                <stop offset="0%"   stopColor="#0F3460" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#06080F" stopOpacity="0" />
              </radialGradient>
              <pattern id="bgDS" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
                <circle cx="8" cy="8" r="0.6" fill="white" fillOpacity="0.07" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="240" height="300" fill="url(#bgDS)" />
            <ellipse cx="120" cy="135" rx="112" ry="129" fill="url(#bgGS)" />
            <g style={{ opacity: 0.25, stroke: E }}>
              <FaceContours eyeLeft={fp[38][0] - 6} eyeRight={fp[43][0] + 6} />
              {mesh.map(([a, b], i) => <line key={i} x1={fp[a][0]} y1={fp[a][1]} x2={fp[b][0]} y2={fp[b][1]} strokeWidth="0.5" fill="none" />)}
            </g>
            <g opacity={0.9}>
              <path d={fpath} fill="none" stroke={E} strokeWidth="1.4" strokeLinejoin="round" />
              <polyline points={pts(fp, [17,18,19,20,21])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={pts(fp, [22,23,24,25,26])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={closedPts(fp, [36,37,38,39,40,41])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={closedPts(fp, [42,43,44,45,46,47])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={pts(fp, [27,28,29,30])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={pts(fp, [31,32,33,34,35])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={closedPts(fp, [48,49,50,51,52,53,54,55,56,57,58,59])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={closedPts(fp, [60,61,62,63,64,65,66,67])} fill="none" stroke={E} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            {fp.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.6} fill={E} style={{ ...landmarkStyle, color: E }} />)}
            {reticle.map(points => <polyline key={points} points={points} fill="none" stroke={E} strokeWidth="2" strokeLinecap="round" />)}
          </svg>
          <div style={{ position: 'absolute', top: 12, left: 12, display: 'inline-flex', alignItems: 'center', gap: 4, borderRadius: 20, padding: '3px 8px', fontFamily: fSans, fontSize: 10, fontWeight: 600, color: E, background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.4)' }}>✓ Match</div>
        </div>
        {/* Data panel */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 rounded-lg border border-white/10 bg-slate-950/25 p-3 min-[480px]:self-stretch">
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
              <span data-pipeline-score style={{ fontFamily: fMono, fontSize: 30, fontVariantNumeric: 'tabular-nums', color: E, letterSpacing: '-0.02em', lineHeight: 1 }}>0.58</span>
              <span style={{ fontFamily: fMono, fontSize: 12, color: '#94A3B8' }}>&thinsp;/ 0.52</span>
            </div>
            <div style={{ fontFamily: fSans, fontSize: 11, color: '#94A3B8', marginTop: 3 }}>cosine similarity</div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontFamily: fSans, fontSize: 11, color: '#A8B5C8' }}>Similarity</span>
              <span style={{ fontFamily: fMono, fontSize: 12, color: '#94A3B8' }}>thr 0.52</span>
            </div>
            <div style={{ position: 'relative', height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: '0 42% 0 0', background: `linear-gradient(90deg,${E},#6EE7B7)`, borderRadius: 3 }} />
              <div style={{ position: 'absolute', top: 0, bottom: 0, width: 1, background: '#E2E8F0', left: '52%' }} />
            </div>
          </div>
          <div>
            <div style={{ fontFamily: fSans, fontSize: 12, color: '#94A3B8', marginBottom: 5 }}><span style={{ fontFamily: fMono }}>512-D</span> embedding</div>
            <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 34 }}>
              {BARS.map((h, i) => <div key={i} style={{ flex: 1, height: `${h * 100}%`, background: `linear-gradient(to top,${E},rgba(52,211,153,0.25))`, borderRadius: 1 }} />)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['buffalo_l', 'det_10g'] as const).map(p => (
              <span key={p} style={{ fontFamily: fMono, fontSize: 12, color: `${E}B3`, background: 'rgba(52,211,153,0.07)', border: '1px solid rgba(52,211,153,0.18)', borderRadius: 4, padding: '2px 6px' }}>{p}</span>
            ))}
          </div>
        </div>
      </div>
      {/* Steps */}
      <ul style={{ listStyle: 'none', padding: '10px 12px 6px', margin: 0 }}>
        {STEPS.map((step, i) => (
          <li key={step.label} className="step" style={stepStyle}>
            <div className="rail flex flex-col items-center" style={{ marginBottom: i < 2 ? -12 : 0 }}>
              <div className="icon" style={{ width: 40, height: 40, flexShrink: 0, borderRadius: '50%', border: '1px solid rgba(52,211,153,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0F2A26', color: E }}>
                <span style={{ fontFamily: fSans, fontSize: 12, fontWeight: 600 }}>✓</span>
              </div>
              {i < 2 && <div className={lineClass} style={{ '--p': 1 } as React.CSSProperties} />}
            </div>
            <div className="card" style={{ height: 72, padding: '12px 16px', boxSizing: 'border-box', borderRadius: 10, border: '1px solid rgba(52,211,153,0.4)', background: 'rgba(52,211,153,0.03)', position: 'relative', overflow: 'hidden', alignSelf: 'start' }}>
              <div style={stepTitleStyle}>{step.label}</div>
              <span style={{ ...stepDescStyle, color: E }}>{stepDescription(i, true)}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="px-4 py-2 border-t border-white/[0.05] flex items-center justify-between">
        <span style={{ fontFamily: fSans, fontSize: 10, color: 'rgba(255,255,255,0.18)' }}>AES-256 · FIPS 140-2</span>
        <span className="inline-flex items-center gap-1.5" style={{ fontFamily: fSans, fontSize: 10, color: 'rgba(52,211,153,0.6)' }}>
          <span className="w-1 h-1 rounded-full bg-emerald-400" /> Live
        </span>
      </div>
    </div>
  );
}
