'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Building2,
  LogIn,
  ShieldCheck,
  Camera,
  HardDrive,
  Receipt,
  Cable,
  Gavel,
  Lock,
  Monitor,
  Headphones,
  FileText,
  Download,
  CheckCircle,
  XCircle,
  Send,
  ChevronRight,
} from 'lucide-react';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const FadeUp: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({
  children,
  delay = 0,
  className = '',
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={{ duration: 0.5, delay }}
    className={className}
  >
    {children}
  </motion.div>
);

// ─── Component ────────────────────────────────────────────────────────────────
const LandingPage: React.FC = () => {
  const [formData, setFormData] = useState({
    institution: '',
    department: '',
    rooms: '',
    email: '',
    sis: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    alert(
      "Demande d'évaluation soumise. Un architecte de solutions institutionnelles contactera votre service IT universitaire dans les 24 heures."
    );
  };

  const handleDownload = () => {
    alert('Téléchargement de AttendifyAI_Specs_Entreprise_IT_v4.2.pdf');
  };

  return (
    <div
      className="min-h-screen bg-ds-surface text-ds-on-surface"
      style={{ fontFamily: 'Inter, sans-serif' }}
    >

      {/* ═══════════════════════════════════════════════
          HEADER
      ═══════════════════════════════════════════════ */}
      <header
        className="sticky top-0 z-50 w-full border-b border-ds-outline-variant"
        style={{ backgroundColor: 'rgba(6, 14, 32, 0.95)', backdropFilter: 'blur(12px)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-ds-primary-container flex items-center justify-center">
              <Building2 size={20} className="text-ds-on-primary-container" />
            </div>
            <div>
              <div
                className="text-ds-on-surface font-bold text-base leading-tight"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                AttendifyAI
              </div>
              <div className="text-ds-outline text-[10px] leading-tight tracking-wide">
                Télémétrie Institutionnelle
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {[
              { label: 'Aperçu', href: '#apercu-console' },
              { label: 'Console & Architecture', href: '#apercu-console' },
              { label: 'Portails', href: '#acces-portail' },
              { label: 'Évaluation', href: '#formulaire-evaluation' },
            ].map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="px-3 py-2 text-sm text-ds-on-surface-variant hover:text-ds-on-surface rounded-lg hover:bg-ds-surface-container transition-colors duration-200"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* CTA buttons */}
          <div className="flex items-center gap-3">
            <a
              href="#formulaire-evaluation"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-ds-outline text-sm text-ds-on-surface-variant hover:border-ds-primary hover:text-ds-primary transition-colors duration-200"
            >
              Demander une Évaluation
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ds-primary-container text-ds-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity duration-200"
            >
              <LogIn size={15} />
              Connexion Portail
            </Link>
          </div>
        </div>
      </header>

      {/* ═══════════════════════════════════════════════
          HERO
      ═══════════════════════════════════════════════ */}
      <section className="relative pt-24 pb-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Background glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(37, 99, 235, 0.15) 0%, transparent 70%)',
          }}
        />
        <div className="max-w-4xl mx-auto text-center relative z-10">
          {/* Badge */}
          <FadeUp delay={0}>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-ds-outline-variant text-xs font-medium text-ds-on-surface-variant mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-ds-secondary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-ds-secondary" />
              </span>
              Infrastructure Biométrique Sur Site Entreprise
            </div>
          </FadeUp>

          {/* H1 */}
          <FadeUp delay={0.1}>
            <h1
              className="text-4xl sm:text-5xl lg:text-6xl font-bold text-ds-on-surface leading-tight mb-6"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Présence Automatisée en Amphithéâtre{' '}
              <span className="text-ds-primary">en Moins d'Une Seconde.</span>
            </h1>
          </FadeUp>

          {/* Subtitle */}
          <FadeUp delay={0.15}>
            <p className="text-ds-on-surface-variant text-lg sm:text-xl max-w-3xl mx-auto mb-10 leading-relaxed">
              Conçu pour les amphithéâtres universitaires. Capturez un simple cliché grand angle
              vérifiant jusqu'à <span className="text-ds-on-surface font-medium">300 étudiants</span>{' '}
              avec une précision de{' '}
              <span className="text-ds-secondary font-medium">99,4%</span> — traité à{' '}
              <span className="text-ds-on-surface font-medium">100% sur le matériel du campus.</span>
            </p>
          </FadeUp>

          {/* CTA buttons */}
          <FadeUp delay={0.2}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-ds-primary-container text-ds-on-primary-container font-semibold text-base hover:opacity-90 transition-opacity shadow-lg shadow-blue-900/30"
              >
                <LogIn size={18} />
                Connexion Portail Campus
              </Link>
              <a
                href="#formulaire-evaluation"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-ds-outline text-ds-on-surface-variant font-semibold text-base hover:border-ds-primary hover:text-ds-primary transition-colors"
              >
                Demander une Évaluation
                <ChevronRight size={16} />
              </a>
            </div>
          </FadeUp>

          {/* Stats grid */}
          <FadeUp delay={0.25}>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: "Latence d'Inférence",
                  value: '< 450 ms',
                  sub: 'Xeon / GPU local',
                  valueClass: 'text-ds-primary',
                },
                {
                  label: 'Périmètre de Données',
                  value: '100% Isolé',
                  sub: 'Zéro dépendance cloud',
                  valueClass: 'text-ds-secondary',
                },
                {
                  label: 'Score de Précision',
                  value: '99,4%',
                  sub: 'Précision vectorielle cosinus',
                  valueClass: 'text-ds-primary',
                },
                {
                  label: 'Modèle de Licence',
                  value: 'Perpétuel',
                  sub: 'Zéro abonnement récurrent',
                  valueClass: 'text-ds-tertiary',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-ds-outline-variant p-5 text-left"
                  style={{ backgroundColor: 'rgba(19, 27, 46, 0.80)' }}
                >
                  <div className="text-xs text-ds-outline font-medium mb-2 uppercase tracking-wider">
                    {stat.label}
                  </div>
                  <div
                    className={`text-2xl font-bold ${stat.valueClass} mb-1`}
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    {stat.value}
                  </div>
                  <div className="text-xs text-ds-on-surface-variant">{stat.sub}</div>
                </div>
              ))}
            </div>
          </FadeUp>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════
          CONSOLE PREVIEW
      ═══════════════════════════════════════════════ */}
      <section id="apercu-console" className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <FadeUp>
            <div className="text-center mb-12">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-widest text-ds-secondary mb-4" style={{ backgroundColor: 'rgba(78, 222, 163, 0.12)' }}>
                APERÇU EN DIRECT DU SYSTÈME
              </div>
              <h2
                className="text-3xl sm:text-4xl font-bold text-ds-on-surface mb-4"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Console d'Exploitation Professeur &amp; Registraire
              </h2>
              <p className="text-ds-on-surface-variant max-w-2xl mx-auto">
                Aperçu réel du poste de travail : ingestion de capture en amphithéâtre, alignement
                vectoriel en temps réel et réconciliation SIS.
              </p>
            </div>
          </FadeUp>

          {/* Device status badge */}
          <FadeUp delay={0.05}>
            <div className="flex items-center justify-center gap-2 mb-8">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-ds-outline-variant text-xs text-ds-on-surface-variant" style={{ backgroundColor: 'rgba(19, 27, 46, 0.80)' }}>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-ds-secondary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-ds-secondary" />
                </span>
                État de l'Appareil : Synchronisé (Nœud Local GU-ENG-2)
              </div>
            </div>
          </FadeUp>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* ── Left panel: camera feed ── */}
            <FadeUp delay={0.1}>
              <div className="rounded-2xl border border-ds-outline-variant overflow-hidden" style={{ backgroundColor: '#131b2e' }}>
                {/* Panel header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-ds-outline-variant" style={{ backgroundColor: '#0b1326' }}>
                  <div className="flex items-center gap-2">
                    <Camera size={14} className="text-ds-primary" />
                    <span className="text-xs text-ds-on-surface-variant font-mono">
                      Flux : Caméra IP Overhead Axis #3 (Hall B - Grand Angle 4K)
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-mono text-ds-outline">
                    <span>RÉSOLUTION: 3840 × 2160</span>
                    <span className="text-ds-secondary">LATENCE: 12ms</span>
                  </div>
                </div>

                {/* Camera view simulation */}
                <div
                  className="relative h-80 mx-4 mt-4 rounded-xl overflow-hidden"
                  style={{
                    background: 'linear-gradient(135deg, #060e20 0%, #0d1a32 50%, #060e20 100%)',
                    border: '1px solid #222a3d',
                  }}
                >
                  {/* Grid overlay */}
                  <div
                    className="absolute inset-0 opacity-10"
                    style={{
                      backgroundImage:
                        'linear-gradient(rgba(180,197,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(180,197,255,0.3) 1px, transparent 1px)',
                      backgroundSize: '40px 40px',
                    }}
                  />
                  {/* Bounding boxes */}
                  {[
                    { name: 'Élena Rostova', id: '#104', pct: '98,4%', top: '8%', left: '8%', w: '28%', h: '38%' },
                    { name: 'Marcus Aurel', id: '#118', pct: '96,2%', top: '5%', left: '42%', w: '26%', h: '36%' },
                    { name: 'Sarah Lin', id: '#092', pct: '99,1%', top: '50%', left: '15%', w: '24%', h: '34%' },
                    { name: 'Tariq Vance', id: '#215', pct: '97,8%', top: '48%', left: '55%', w: '27%', h: '36%' },
                  ].map((box) => (
                    <div
                      key={box.id}
                      className="absolute rounded"
                      style={{
                        top: box.top,
                        left: box.left,
                        width: box.w,
                        height: box.h,
                        border: '1.5px solid #4edea3',
                        boxShadow: '0 0 8px rgba(78,222,163,0.3)',
                      }}
                    >
                      <div
                        className="absolute -top-5 left-0 text-[9px] font-mono px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: '#4edea3', color: '#00311f' }}
                      >
                        {box.name} {box.id} · {box.pct} Correspondance
                      </div>
                    </div>
                  ))}
                  {/* Corner markers */}
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-[9px] font-mono text-red-400">REC</span>
                  </div>
                </div>

                {/* Bottom info bars */}
                <div className="px-4 py-3 space-y-2">
                  <div className="flex flex-wrap gap-4 text-[10px] font-mono text-ds-outline border-t border-ds-outline-variant pt-3">
                    <span>Capture Instantanée: 09:05:14 AM</span>
                    <span className="text-ds-secondary">Cache Mémoire Volatile: PURGÉ (Vidage RAM Confirmé)</span>
                  </div>
                  <div className="flex flex-wrap gap-4 text-[10px] font-mono text-ds-outline">
                    <span>Seuil de Distance Vectorielle: 0,68 Cosinus</span>
                    <span>Matériel d'Inférence: Double Xeon Gold 6338N (Local)</span>
                  </div>
                </div>
              </div>
            </FadeUp>

            {/* ── Right panel: attendance reconciliation ── */}
            <FadeUp delay={0.15}>
              <div className="rounded-2xl border border-ds-outline-variant overflow-hidden" style={{ backgroundColor: '#131b2e' }}>
                {/* Session header */}
                <div className="px-5 py-4 border-b border-ds-outline-variant" style={{ backgroundColor: '#0b1326' }}>
                  <div className="text-sm font-semibold text-ds-on-surface mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    CS840 : Architecture Informatique Avancée
                  </div>
                  <div className="text-xs text-ds-on-surface-variant">
                    Section 02 • Prof. A. Vance
                  </div>
                  <div className="text-xs text-ds-outline">Hall B • Amphithéâtre 4</div>
                </div>

                {/* Stats + ring */}
                <div className="px-5 py-4 flex items-center gap-6">
                  <div className="relative w-20 h-20 flex-shrink-0">
                    <svg viewBox="0 0 36 36" className="w-20 h-20 -rotate-90">
                      <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#222a3d" strokeWidth="3" />
                      <circle
                        cx="18" cy="18" r="15.9155" fill="none"
                        stroke="#4edea3" strokeWidth="3"
                        strokeDasharray="95 5"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-base font-bold text-ds-secondary" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>95%</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-3xl font-bold text-ds-on-surface" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>61 <span className="text-ds-outline text-xl">/ 64</span></div>
                    <div className="text-sm text-ds-secondary font-medium">95,3% Présents</div>
                    <div className="text-xs text-ds-on-surface-variant mt-0.5">3 Étudiants Non Vérifiés / Absents</div>
                  </div>
                </div>

                {/* Student list */}
                <div className="px-5 space-y-2 pb-4">
                  {[
                    { name: 'Élena Rostova', id: '#104', status: 'verified' },
                    { name: 'Marcus Aurel', id: '#118', status: 'verified' },
                    { name: 'Sarah Lin', id: '#092', status: 'verified' },
                    { name: 'Devon Kim', id: '#081', status: 'absent' },
                  ].map((s) => (
                    <div key={s.id} className="flex items-center justify-between py-2 border-b border-ds-outline-variant last:border-0">
                      <div>
                        <span className="text-sm text-ds-on-surface">{s.name}</span>
                        <span className="ml-2 text-xs text-ds-outline font-mono">ID {s.id}</span>
                      </div>
                      {s.status === 'verified' ? (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'rgba(78, 222, 163, 0.15)', color: '#4edea3' }}
                        >
                          <CheckCircle size={10} />
                          Vérifié
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'rgba(141, 144, 160, 0.15)', color: '#8d90a0' }}
                        >
                          <XCircle size={10} />
                          Absent / Non Vérifié
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Export button */}
                <div className="px-5 pb-5">
                  <button className="w-full py-2.5 rounded-xl text-sm font-semibold text-ds-on-primary-container bg-ds-primary-container hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                    <Send size={15} />
                    Confirmer &amp; Exporter le Registre vers le Registraire Universitaire
                  </button>
                  <p className="text-center text-[10px] text-ds-outline mt-2">
                    Soumis directement à l'instance Banner / Canvas SIS sans relais cloud
                  </p>
                </div>
              </div>
            </FadeUp>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════
          PORTAILS SECTION
      ═══════════════════════════════════════════════ */}
      <section id="acces-portail" className="py-20 px-4 sm:px-6 lg:px-8 bg-ds-surface-container-low">
        <div className="max-w-7xl mx-auto">
          <FadeUp>
            <div className="text-center mb-12">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-widest text-ds-primary mb-4" style={{ backgroundColor: 'rgba(180, 197, 255, 0.12)' }}>
                PASSERELLE D'ACCÈS INSTITUTIONNEL
              </div>
              <h2
                className="text-3xl sm:text-4xl font-bold text-ds-on-surface mb-4"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Connexion Rapide au Portail Campus
              </h2>
              <p className="text-ds-on-surface-variant max-w-2xl mx-auto">
                Authentification directe basée sur les rôles vers le nœud local de votre université.
                SSO via SAML 2.0 / Shibboleth campus.
              </p>
            </div>
          </FadeUp>

          <div className="grid sm:grid-cols-2 gap-5">
            {[
              {
                icon: HardDrive,
                title: 'Souveraineté du Matériel Local',
                desc: "Fonctionne entièrement sur les serveurs de campus standards 2U sans dépendance internet externe.",
                color: 'text-ds-primary',
                bg: 'rgba(180, 197, 255, 0.10)',
              },
              {
                icon: ShieldCheck,
                title: 'Zéro Rétention d\'Image Brute',
                desc: "Les photos sont effacées de la RAM en 400 ms. Seuls des vecteurs mathématiques à 512 flottants sont enregistrés.",
                color: 'text-ds-secondary',
                bg: 'rgba(78, 222, 163, 0.10)',
              },
              {
                icon: Receipt,
                title: 'Achat Institutionnel Perpétuel Unique',
                desc: "Aucun abonnement mensuel par étudiant. Acquis via licence campus à vie.",
                color: 'text-ds-tertiary',
                bg: 'rgba(255, 185, 95, 0.10)',
              },
              {
                icon: Cable,
                title: 'Hub d\'Intégration LMS & SIS Natif',
                desc: "Connecteurs certifiés pour Ellucian Banner, Canvas LMS, Blackboard Learn et Moodle.",
                color: 'text-ds-primary',
                bg: 'rgba(180, 197, 255, 0.10)',
              },
            ].map((card, i) => (
              <FadeUp key={card.title} delay={i * 0.08}>
                <div
                  className="rounded-2xl border border-ds-outline-variant p-6 flex gap-4 hover:border-ds-outline transition-colors duration-200"
                  style={{ backgroundColor: '#171f33' }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: card.bg }}
                  >
                    <card.icon size={22} className={card.color} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-ds-on-surface mb-1.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      {card.title}
                    </h3>
                    <p className="text-sm text-ds-on-surface-variant leading-relaxed">{card.desc}</p>
                  </div>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════
          INFRASTRUCTURE SECTION
      ═══════════════════════════════════════════════ */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <FadeUp>
            <div className="text-center mb-12">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-widest text-ds-tertiary mb-4" style={{ backgroundColor: 'rgba(255, 185, 95, 0.12)' }}>
                GOUVERNANCE DE L'INFRASTRUCTURE
              </div>
              <h2
                className="text-3xl sm:text-4xl font-bold text-ds-on-surface mb-4"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Conçu pour la Souveraineté IT du Campus,
                <br />
                Sans Enfermement Propriétaire
              </h2>
              <p className="text-ds-on-surface-variant max-w-2xl mx-auto mb-5">
                AttendifyAI s'installe directement sur les clusters de serveurs campus existants ou des unités rack préconfigurées. Calcul entièrement sur site avec souveraineté absolue des données.
              </p>
              <div
                className="inline-block px-4 py-1.5 rounded-full text-xs font-medium text-ds-secondary border border-ds-outline-variant"
                style={{ backgroundColor: 'rgba(78, 222, 163, 0.08)' }}
              >
                ISO/IEC 27001 • Évaluation Complète HECVAT Conforme
              </div>
            </div>
          </FadeUp>

          <div className="grid sm:grid-cols-2 gap-6">
            {[
              {
                icon: HardDrive,
                title: 'Souveraineté du Matériel Local',
                desc: "Déploiement sur vos serveurs Linux ou Windows existants. Aucun accès internet requis après installation. Architecture 100% air-gap compatible.",
                bullets: ['• Compatible Intel/AMD AVX-512', '• Accélération NVIDIA TensorRT Optionnelle'],
                color: 'text-ds-primary',
                bg: 'rgba(180, 197, 255, 0.10)',
              },
              {
                icon: ShieldCheck,
                title: 'Protocole Zéro Rétention d\'Image Brute',
                desc: "Aucune image de visage n'est jamais stockée sur le disque. Le pipeline éphémère assure une purge garantie à chaque cycle d'inférence.",
                bullets: ['• Vidage du Tampon Éphémère', '• Signatures Cryptographiquement Irréversibles'],
                color: 'text-ds-secondary',
                bg: 'rgba(78, 222, 163, 0.10)',
              },
              {
                icon: Receipt,
                title: 'Achat Institutionnel Perpétuel Clé en Main',
                desc: "Tarification transparente à coût unique. Aucune facturation par étudiant, aucun abonnement SaaS. Idéal pour les cycles budgétaires institutionnels.",
                bullets: ['• Zéro Niveau par Étudiant', '• Adapté aux Dépenses d\'Investissement'],
                color: 'text-ds-tertiary',
                bg: 'rgba(255, 185, 95, 0.10)',
              },
              {
                icon: Cable,
                title: 'Hub d\'Intégration LMS & SIS Natif',
                desc: "Connecteurs pré-certifiés pour les principales plateformes éducatives. Synchronisation bidirectionnelle des registres de présence.",
                bullets: ['• Cœur LTI 1.3 Certifié', '• Interrogation Bidirectionnelle du Registre'],
                color: 'text-ds-primary',
                bg: 'rgba(180, 197, 255, 0.10)',
              },
            ].map((card, i) => (
              <FadeUp key={card.title} delay={i * 0.08}>
                <div
                  className="rounded-2xl border border-ds-outline-variant p-7 hover:border-ds-outline transition-colors duration-200 h-full"
                  style={{ backgroundColor: '#171f33' }}
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center mb-5"
                    style={{ backgroundColor: card.bg }}
                  >
                    <card.icon size={24} className={card.color} />
                  </div>
                  <h3
                    className="font-bold text-lg text-ds-on-surface mb-2"
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    {card.title}
                  </h3>
                  <p className="text-sm text-ds-on-surface-variant mb-4 leading-relaxed">{card.desc}</p>
                  <div className="space-y-1">
                    {card.bullets.map((b) => (
                      <div key={b} className={`text-xs font-mono ${card.color}`}>{b}</div>
                    ))}
                  </div>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════
          COMPLIANCE & ROI
      ═══════════════════════════════════════════════ */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-ds-surface-container-low">
        <div className="max-w-7xl mx-auto">
          <FadeUp>
            <div className="text-center mb-12">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-widest text-ds-error mb-4" style={{ backgroundColor: 'rgba(255, 180, 171, 0.12)' }}>
                RIGUEUR JURIDIQUE &amp; ACADÉMIQUE
              </div>
              <h2
                className="text-3xl sm:text-4xl font-bold text-ds-on-surface mb-4"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Dépassant les Normes de Confidentialité
                <br />du Ministère de l'Éducation
              </h2>
              <p className="text-ds-on-surface-variant max-w-2xl mx-auto">
                Conçu pour donner une totale tranquillité d'esprit aux Conseillers Juridiques Universitaires, aux RSSI et aux Comités de Droits Étudiants.
              </p>
            </div>
          </FadeUp>

          {/* Compliance cards */}
          <div className="grid md:grid-cols-3 gap-5 mb-14">
            {[
              {
                icon: ShieldCheck,
                title: 'Conformité RGPD',
                desc: "Les données de vérification de présence restent définies sous les Dossiers Académiques Universitaires. Aucun accès par des tiers, zéro commercialisation biométrique.",
                tag: '34 CFR § 99.31 Modèle de Contrôle Direct',
                color: 'text-ds-secondary',
                bg: 'rgba(78, 222, 163, 0.10)',
                tagColor: 'text-ds-secondary',
                tagBg: 'rgba(78, 222, 163, 0.12)',
              },
              {
                icon: Gavel,
                title: 'Article 9 RGPD (Catégorie Spéciale)',
                desc: "Répond aux directives européennes de confidentialité des campus. Capacité complète d'opt-in étudiant et droit d'effacement des données en un clic.",
                tag: 'Architecture de Consentement Explicite Intégrée',
                color: 'text-ds-tertiary',
                bg: 'rgba(255, 185, 95, 0.10)',
                tagColor: 'text-ds-tertiary',
                tagBg: 'rgba(255, 185, 95, 0.12)',
              },
              {
                icon: Lock,
                title: 'Réseau Isolé Approuvé',
                desc: "Certifié pour les sous-réseaux départementaux isolés. Même si le WAN campus perd la connexion, les présences sont enregistrées localement.",
                tag: 'Zéro Ping de Télémétrie Sortante',
                color: 'text-ds-primary',
                bg: 'rgba(180, 197, 255, 0.10)',
                tagColor: 'text-ds-primary',
                tagBg: 'rgba(180, 197, 255, 0.12)',
              },
            ].map((card, i) => (
              <FadeUp key={card.title} delay={i * 0.08}>
                <div
                  className="rounded-2xl border border-ds-outline-variant p-6 h-full flex flex-col"
                  style={{ backgroundColor: '#171f33' }}
                >
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: card.bg }}>
                    <card.icon size={22} className={card.color} />
                  </div>
                  <h3 className="font-bold text-ds-on-surface mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {card.title}
                  </h3>
                  <p className="text-sm text-ds-on-surface-variant leading-relaxed mb-4 flex-1">{card.desc}</p>
                  <span
                    className={`inline-block text-[10px] font-semibold px-2.5 py-1 rounded-full ${card.tagColor}`}
                    style={{ backgroundColor: card.tagBg }}
                  >
                    {card.tag}
                  </span>
                </div>
              </FadeUp>
            ))}
          </div>

          {/* ROI Comparison */}
          <FadeUp>
            <div className="grid md:grid-cols-2 gap-6">
              {/* Bad column */}
              <div
                className="rounded-2xl border border-ds-outline-variant p-7"
                style={{ backgroundColor: 'rgba(147, 0, 10, 0.08)' }}
              >
                <div className="flex items-center gap-2 mb-5">
                  <XCircle size={18} className="text-ds-error" />
                  <h3 className="font-bold text-ds-on-surface" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Appel Nominal Traditionnel &amp; Badges
                  </h3>
                </div>
                <div className="space-y-3">
                  {[
                    '15 à 20 minutes perdues par cours de 2 heures pour l\'appel manuel',
                    'Forte vulnérabilité au proxy de présence — les étudiants peuvent signer pour leurs pairs',
                    'Mises à jour SIS retardées — saisies manuelles souvent incomplètes',
                    '~16% du temps pédagogique perdu sur l\'ensemble du semestre',
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5">
                      <XCircle size={14} className="text-ds-error flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-ds-on-surface-variant">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Good column */}
              <div
                className="rounded-2xl border border-ds-outline-variant p-7"
                style={{ backgroundColor: 'rgba(78, 222, 163, 0.05)' }}
              >
                <div className="flex items-center gap-2 mb-5">
                  <CheckCircle size={18} className="text-ds-secondary" />
                  <h3 className="font-bold text-ds-on-surface" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Moteur Sur Site AttendifyAI
                  </h3>
                </div>
                <div className="space-y-3">
                  {[
                    'Capture en < 1 seconde — présence de 300 étudiants en une seule prise de vue',
                    'Zéro risque de proxy : précision biologique de 99,4% sur les vecteurs faciaux',
                    'Réconciliation automatisée directe vers le SIS — zéro saisie manuelle',
                    '100% des heures de cours préservées pour l\'enseignement',
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5">
                      <CheckCircle size={14} className="text-ds-secondary flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-ds-on-surface-variant">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </FadeUp>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════
          CTA / PILOT FORM
      ═══════════════════════════════════════════════ */}
      <section id="formulaire-evaluation" className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-14 items-start">
            {/* Left copy */}
            <FadeUp>
              <div>
                <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-widest text-ds-secondary mb-5" style={{ backgroundColor: 'rgba(78, 222, 163, 0.12)' }}>
                  PROGRAMME PILOTE CAMPUS
                </div>
                <h2
                  className="text-3xl sm:text-4xl font-bold text-ds-on-surface mb-5 leading-tight"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Déployez AttendifyAI dans Votre Département ce Semestre.
                </h2>
                <p className="text-ds-on-surface-variant mb-8 leading-relaxed">
                  Demandez votre kit d'évaluation matérielle pour 30 jours. Un appareil 1U préconfiguré est livré directement à votre service informatique, avec un architecte systèmes dédié pour la calibration complète.
                </p>
                <div className="space-y-4">
                  {[
                    {
                      icon: Monitor,
                      title: 'Prêt de Matériel 30 Jours',
                      desc: 'Appareil 1U préconfiguré livré directement au service informatique du campus.',
                    },
                    {
                      icon: Headphones,
                      title: 'Architecte Systèmes Dédié',
                      desc: 'Ingénieur assigné pour la calibration SIS locale et des flux caméra.',
                    },
                  ].map((f) => (
                    <div key={f.title} className="flex gap-4 items-start p-4 rounded-xl border border-ds-outline-variant" style={{ backgroundColor: '#171f33' }}>
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(78, 222, 163, 0.12)' }}>
                        <f.icon size={18} className="text-ds-secondary" />
                      </div>
                      <div>
                        <div className="font-semibold text-ds-on-surface text-sm mb-0.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                          {f.title}
                        </div>
                        <div className="text-xs text-ds-on-surface-variant">{f.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </FadeUp>

            {/* Right: form */}
            <FadeUp delay={0.1}>
              <div
                className="rounded-2xl border border-ds-outline-variant p-7"
                style={{ backgroundColor: '#171f33' }}
              >
                <h3
                  className="font-bold text-xl text-ds-on-surface mb-6"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Planifier une Évaluation Campus
                </h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs text-ds-on-surface-variant mb-1.5">
                      Nom de l'Établissement / Université
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="ex. Université Paris-Sorbonne"
                      value={formData.institution}
                      onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-ds-outline-variant bg-ds-surface text-ds-on-surface text-sm placeholder-ds-outline focus:outline-none focus:border-ds-primary transition-colors"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-ds-on-surface-variant mb-1.5">
                        Département / Faculté
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="ex. Sciences Informatiques"
                        value={formData.department}
                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-ds-outline-variant bg-ds-surface text-ds-on-surface text-sm placeholder-ds-outline focus:outline-none focus:border-ds-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-ds-on-surface-variant mb-1.5">
                        Nombre de Salles
                      </label>
                      <select
                        required
                        value={formData.rooms}
                        onChange={(e) => setFormData({ ...formData, rooms: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-ds-outline-variant bg-ds-surface text-ds-on-surface text-sm focus:outline-none focus:border-ds-primary transition-colors"
                      >
                        <option value="">Sélectionner</option>
                        <option value="1-5">1 – 5</option>
                        <option value="6-20">6 – 20</option>
                        <option value="21-50">21 – 50</option>
                        <option value="50+">50+</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-ds-on-surface-variant mb-1.5">
                      Email IT Institutionnel (.edu / .ac)
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="it-admin@universite.edu"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-ds-outline-variant bg-ds-surface text-ds-on-surface text-sm placeholder-ds-outline focus:outline-none focus:border-ds-primary transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-ds-on-surface-variant mb-1.5">
                      SIS / LMS Principal Actuel
                    </label>
                    <select
                      required
                      value={formData.sis}
                      onChange={(e) => setFormData({ ...formData, sis: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-ds-outline-variant bg-ds-surface text-ds-on-surface text-sm focus:outline-none focus:border-ds-primary transition-colors"
                    >
                      <option value="">Sélectionner votre SIS / LMS</option>
                      <option value="banner">Ellucian Banner</option>
                      <option value="canvas">Canvas LMS</option>
                      <option value="blackboard">Blackboard Learn</option>
                      <option value="moodle">Moodle</option>
                      <option value="other">Autre</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl font-semibold text-sm text-ds-on-primary-container bg-ds-primary-container hover:opacity-90 transition-opacity flex items-center justify-center gap-2 mt-2"
                  >
                    <Send size={15} />
                    Soumettre la Demande d'Évaluation Institutionnelle
                  </button>
                  <p className="text-center text-[10px] text-ds-outline mt-1">
                    Nécessite une vérification institutionnelle. Nous ne vendons ni ne partageons les coordonnées.
                  </p>
                </form>
              </div>
            </FadeUp>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════
          DOWNLOAD BANNER
      ═══════════════════════════════════════════════ */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 bg-ds-surface-container">
        <FadeUp>
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 rounded-2xl border border-ds-outline-variant p-6" style={{ backgroundColor: '#222a3d' }}>
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(180, 197, 255, 0.12)' }}>
                <FileText size={22} className="text-ds-primary" />
              </div>
              <div>
                <div className="font-semibold text-ds-on-surface text-sm mb-0.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Livre Blanc Architecture IT Campus (PDF)
                </div>
                <div className="text-xs text-ds-on-surface-variant">
                  Spécifications techniques complètes, schémas d'intégration SIS et guides de déploiement on-premise.
                </div>
              </div>
            </div>
            <button
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-ds-outline text-sm font-medium text-ds-on-surface hover:border-ds-primary hover:text-ds-primary transition-colors whitespace-nowrap flex-shrink-0"
            >
              <Download size={15} />
              Télécharger le Livre Blanc IT (4,8 Mo)
            </button>
          </div>
        </FadeUp>
      </section>

      {/* ═══════════════════════════════════════════════
          FOOTER
      ═══════════════════════════════════════════════ */}
      <footer className="bg-ds-surface-container-lowest border-t border-ds-outline-variant pt-14 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-10">
            {/* Col 1: Logo + desc */}
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-8 h-8 rounded-lg bg-ds-primary-container flex items-center justify-center">
                  <Building2 size={16} className="text-ds-on-primary-container" />
                </div>
                <span className="font-bold text-ds-on-surface" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  AttendifyAI
                </span>
              </div>
              <p className="text-xs text-ds-on-surface-variant leading-relaxed">
                Infrastructure de présence biométrique sur site pour les établissements d'enseignement supérieur. Souveraineté des données garantie.
              </p>
            </div>

            {/* Col 2 */}
            <div>
              <h4 className="text-xs font-semibold text-ds-on-surface mb-4 uppercase tracking-wider">
                Gouvernance &amp; Certifications
              </h4>
              <ul className="space-y-2.5">
                {['ISO/IEC 27001', 'HECVAT Conforme', 'RGPD Article 9', 'FERPA § 99.31'].map((l) => (
                  <li key={l}>
                    <a href="#" className="text-xs text-ds-on-surface-variant hover:text-ds-on-surface transition-colors">
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 3 */}
            <div>
              <h4 className="text-xs font-semibold text-ds-on-surface mb-4 uppercase tracking-wider">
                Politiques Institutionnelles
              </h4>
              <ul className="space-y-2.5">
                {[
                  'Divulgation RGPD',
                  'Accord SLA Campus',
                  'Politique de Confidentialité',
                  'Droits Étudiants',
                ].map((l) => (
                  <li key={l}>
                    <a href="#" className="text-xs text-ds-on-surface-variant hover:text-ds-on-surface transition-colors">
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 4 */}
            <div>
              <h4 className="text-xs font-semibold text-ds-on-surface mb-4 uppercase tracking-wider">
                Opérations IT Campus
              </h4>
              <ul className="space-y-2.5">
                {[
                  'Spécifications Enclave Matérielle',
                  'Documentation API',
                  'Guide d\'Intégration SIS',
                  'Support Technique',
                ].map((l) => (
                  <li key={l}>
                    <a href="#" className="text-xs text-ds-on-surface-variant hover:text-ds-on-surface transition-colors">
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="border-t border-ds-outline-variant pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-ds-outline">
              © 2025 AttendifyAI Academic Systems Inc. Tous droits institutionnels réservés.
            </p>
            <div className="flex items-center gap-5">
              {['Divulgation RGPD', 'Accord SLA Campus', 'Spécifications Enclave Matérielle'].map((l) => (
                <a key={l} href="#" className="text-xs text-ds-outline hover:text-ds-on-surface-variant transition-colors">
                  {l}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
