'use client';

import { motion } from 'framer-motion';
import { 
  Camera, 
  UploadCloud, 
  Brain, 
  Database, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Sparkles
} from 'lucide-react';
import Notification from './Notification';

export type ProcessStep = 
  | 'idle'
  | 'ready'
  | 'uploading'
  | 'analyzing'
  | 'saving'
  | 'completed'
  | 'error';

interface ProcessStatusProps {
  step: ProcessStep;
  errorMessage?: string | null;
  sessionId?: number | null;
  stats?: {
    total: number;
    present: number;
    absent: number;
  } | null;
}

export default function ProcessStatus({
  step,
  errorMessage,
  sessionId,
  stats
}: ProcessStatusProps) {
  if (step === 'idle') return null;

  const stepsConfig = [
    {
      id: 'ready',
      label: 'Photo Capturée',
      desc: 'Image prête pour analyse',
      icon: Camera,
    },
    {
      id: 'uploading',
      label: 'Transmission',
      desc: 'Envoi sécurisé au serveur',
      icon: UploadCloud,
    },
    {
      id: 'analyzing',
      label: 'Traitement IA',
      desc: 'Détection des visages (InsightFace)',
      icon: Brain,
    },
    {
      id: 'completed',
      label: 'Enregistrement BDD',
      desc: 'Feuille de présence sauvegardée',
      icon: Database,
    },
  ];

  const getStepStatus = (stepId: string) => {
    if (step === 'error') return 'error';

    const order = ['ready', 'uploading', 'analyzing', 'saving', 'completed'];
    const currentIndex = order.indexOf(step);
    const targetIndex = order.indexOf(stepId);

    if (step === 'completed') return 'done';
    if (currentIndex > targetIndex) return 'done';
    if (currentIndex === targetIndex) return 'active';
    return 'pending';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-5 rounded-md bg-white dark:bg-[#1b1f24] border border-[#e2e2de] dark:border-[#2c3138] space-y-4"
    >
      {/* Header Statut */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded bg-[#f2f5f8] dark:bg-[#1f3a5f]/30 text-[#1f3a5f] dark:text-blue-300">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold text-[#1a1c1b] dark:text-white">
              Pipeline de Traitement IA &amp; Base de Données
            </h3>
            <p className="text-xs text-[#5a6065] dark:text-slate-400">
              Statut en temps réel du processus de reconnaissance
            </p>
          </div>
        </div>

        {/* Badge Résultat Global */}
        {step === 'completed' && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#f2f7f4] text-[#2f6b4f] dark:bg-emerald-900/30 dark:text-emerald-300 border border-[#2f6b4f]/30 dark:border-emerald-800 tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Enregistré en Base de Données
            {sessionId ? ` (#${sessionId})` : ''}
          </span>
        )}

        {step === 'error' && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#faf2f2] text-[#9b2c2c] dark:bg-rose-900/30 dark:text-rose-300 border border-[#9b2c2c]/30 dark:border-rose-800">
            <AlertCircle className="w-3.5 h-3.5" />
            Échec du Processus
          </span>
        )}

        {(step === 'uploading' || step === 'analyzing' || step === 'saving') && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#faf6ed] text-[#8a6d1d] dark:bg-amber-900/30 dark:text-amber-300 border border-[#8a6d1d]/30 dark:border-amber-800">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Traitement en cours...
          </span>
        )}
      </div>

      {/* Stepper Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {stepsConfig.map((item) => {
          const status = getStepStatus(item.id);
          const Icon = item.icon;

          return (
            <div
              key={item.id}
              className={`p-3.5 rounded border transition-all ${
                status === 'done'
                  ? 'bg-[#f2f7f4] dark:bg-emerald-950/20 border-[#2f6b4f]/30 dark:border-emerald-800/60 text-[#2f6b4f] dark:text-emerald-200'
                  : status === 'active'
                  ? 'bg-[#f2f5f8] dark:bg-[#1f3a5f]/30 border-[#1f3a5f]/40 dark:border-blue-700 text-[#1f3a5f] dark:text-blue-200'
                  : status === 'error'
                  ? 'bg-[#faf2f2] dark:bg-rose-950/20 border-[#9b2c2c]/30 dark:border-rose-800/60 text-[#9b2c2c] dark:text-rose-200'
                  : 'bg-[#fafaf8] dark:bg-[#14171a] border-[#e2e2de] dark:border-[#2c3138] text-[#7e848a] dark:text-slate-400 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`p-1.5 rounded ${
                    status === 'done'
                      ? 'bg-white/80 text-[#2f6b4f] dark:bg-emerald-900/50 dark:text-emerald-300'
                      : status === 'active'
                      ? 'bg-white/80 text-[#1f3a5f] dark:bg-[#1f3a5f]/50 dark:text-blue-300'
                      : status === 'error'
                      ? 'bg-white/80 text-[#9b2c2c] dark:bg-rose-900/50 dark:text-rose-300'
                      : 'bg-[#efefec] dark:bg-[#232830] text-[#7e848a] dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                {status === 'done' && <CheckCircle2 className="w-4 h-4 text-[#2f6b4f] dark:text-emerald-400" />}
                {status === 'active' && <Loader2 className="w-4 h-4 text-[#1f3a5f] dark:text-blue-400 animate-spin" />}
                {status === 'error' && <AlertCircle className="w-4 h-4 text-[#9b2c2c]" />}
              </div>

              <p className="text-xs font-semibold">{item.label}</p>
              <p className="text-[11px] opacity-80 leading-tight mt-0.5">{item.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Message d'erreur détaillé */}
      {step === 'error' && errorMessage && (
        <Notification type="error" message={errorMessage} />
      )}

      {/* Message de confirmation de sauvegarde en base */}
      {step === 'completed' && (
        <div className="p-3 bg-[#f2f7f4] dark:bg-emerald-900/20 border border-[#2f6b4f]/30 dark:border-emerald-800 rounded flex flex-wrap items-center justify-between gap-2 text-xs text-[#2f6b4f] dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2f6b4f] dark:text-emerald-400 flex-shrink-0" />
            <span>
              La session a été persistée dans la base MySQL.
              {stats && (
                <strong className="ml-1 font-semibold tabular-nums">
                  ({stats.present} présents / {stats.total} inscrits)
                </strong>
              )}
            </span>
          </div>
          {sessionId && (
            <span className="font-mono bg-white/80 dark:bg-emerald-800/50 px-2 py-0.5 rounded border border-[#2f6b4f]/20 text-[11px] tabular-nums">
              Session ID : {sessionId}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
}
