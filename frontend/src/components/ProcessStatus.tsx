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
      className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4"
    >
      {/* Header Statut */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Pipeline de Traitement IA & Base de Données
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Statut en temps réel du processus de reconnaissance
            </p>
          </div>
        </div>

        {/* Badge Résultat Global */}
        {step === 'completed' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Enregistré en Base de Données
            {sessionId ? ` (#${sessionId})` : ''}
          </span>
        )}

        {step === 'error' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300 border border-red-200 dark:border-red-800">
            <AlertCircle className="w-3.5 h-3.5" />
            Échec du Processus
          </span>
        )}

        {(step === 'uploading' || step === 'analyzing' || step === 'saving') && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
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
              className={`p-3.5 rounded-xl border transition-all ${
                status === 'done'
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                  : status === 'active'
                  ? 'bg-brand-50/80 dark:bg-brand-950/30 border-brand-300 dark:border-brand-700 text-brand-900 dark:text-brand-200 ring-2 ring-brand-400/20'
                  : status === 'error'
                  ? 'bg-red-50/60 dark:bg-red-950/20 border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`p-1.5 rounded-lg ${
                    status === 'done'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : status === 'active'
                      ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300'
                      : status === 'error'
                      ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                {status === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                {status === 'active' && <Loader2 className="w-4 h-4 text-brand-600 dark:text-brand-400 animate-spin" />}
                {status === 'error' && <AlertCircle className="w-4 h-4 text-red-500" />}
              </div>

              <p className="text-xs font-semibold">{item.label}</p>
              <p className="text-[11px] opacity-80 leading-tight mt-0.5">{item.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Message d'erreur détaillé */}
      {step === 'error' && errorMessage && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Erreur de traitement</p>
            <p className="opacity-90">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Message de confirmation de sauvegarde en base */}
      {step === 'completed' && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span>
              La session a été persistée dans la base MySQL. 
              {stats && (
                <strong className="ml-1 font-semibold">
                  ({stats.present} présents / {stats.total} inscrits)
                </strong>
              )}
            </span>
          </div>
          {sessionId && (
            <span className="font-mono bg-emerald-100 dark:bg-emerald-800/50 px-2 py-0.5 rounded text-[11px]">
              Session ID : {sessionId}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
}
