'use client';

import { useState } from 'react';
import { 
  CheckCircle, 
  XCircle, 
  TrendingUp, 
  Users, 
  UserCheck, 
  UserX, 
  Database,
  ArrowUpDown,
  Search,
  Sparkles
} from 'lucide-react';
import { AttendanceResult } from '../services/api';

interface AttendanceResultsProps {
  results: AttendanceResult;
  onToggleStatus?: (studentId: number, currentStatus: 'present' | 'absent') => void;
}

export default function AttendanceResults({ results, onToggleStatus }: AttendanceResultsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'present' | 'absent'>('all');

  if (!results || !results.present_students || !results.absent_students) {
    return (
      <div className="card p-5">
        <p className="text-slate-500 dark:text-slate-400">Aucun résultat disponible</p>
      </div>
    );
  }

  const attendanceRate = results.total_students > 0 
    ? Math.round((results.present / results.total_students) * 100) 
    : 0;

  // Filtrage par nom et mode
  const filteredPresent = results.present_students.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredAbsent = results.absent_students.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* ── BANNIÈRE STATUT PROCESSUS & BASE DE DONNÉES ── */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Présences Enregistrées en Base de Données
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                PERSISTÉ
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Session n° <span className="font-semibold text-slate-800 dark:text-slate-200">#{results.session_id}</span> validée • Données synchronisées avec MySQL
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 shadow-sm w-fit">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Reconnaissance InsightFace active</span>
        </div>
      </div>

      {/* ── RÉSUMÉ CHIFFRÉ ── */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Bilan de la séance
          </h2>
          <div className="flex items-center gap-1.5 bg-brand-50 dark:bg-brand-900/20 px-3 py-1.5 rounded-lg border border-brand-100 dark:border-brand-800">
            <TrendingUp className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span className="text-sm font-semibold text-brand-700 dark:text-brand-300">
              {attendanceRate}% de présence
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2 mb-1">
              <Users className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <p className="text-xs text-slate-500 dark:text-slate-400">Total Inscrits</p>
            </div>
            <p className="text-xl font-bold text-slate-900 dark:text-white">
              {results.total_students}
            </p>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl p-3 border border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center gap-2 mb-1">
              <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs text-emerald-700 dark:text-emerald-400">Présents Détectés</p>
            </div>
            <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {results.present}
            </p>
          </div>

          <div className="bg-red-50 dark:bg-red-950/20 rounded-xl p-3 border border-red-200 dark:border-red-800">
            <div className="flex items-center gap-2 mb-1">
              <UserX className="h-4 w-4 text-red-600 dark:text-red-400" />
              <p className="text-xs text-red-700 dark:text-red-400">Absents Marqués</p>
            </div>
            <p className="text-xl font-bold text-red-600 dark:text-red-400">
              {results.absent}
            </p>
          </div>
        </div>
      </div>

      {/* ── BARRE DE RECHERCHE ET FILTRES ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher un étudiant..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field pl-9 py-2 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Tous ({results.total_students})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('present')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterMode === 'present'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Présents ({results.present})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('absent')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterMode === 'absent'
                ? 'bg-white dark:bg-slate-700 text-red-600 dark:text-red-400 shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Absents ({results.absent})
          </button>
        </div>
      </div>

      {/* ── LISTES DÉTAILLÉES (PRÉSENTS & ABSENTS) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Colonne Présents */}
        {(filterMode === 'all' || filterMode === 'present') && (
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Étudiants Présents ({filteredPresent.length})
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-400">Score de similarité</span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {filteredPresent.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">Aucun étudiant dans cette sélection</p>
              ) : (
                filteredPresent.map((student) => {
                  const confidencePct = Math.round((student.confidence || 1) * 100);

                  return (
                    <div
                      key={student.student_id}
                      className="p-3 bg-emerald-50/60 dark:bg-emerald-950/20 rounded-xl border border-emerald-100 dark:border-emerald-800/60 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {student.name}
                          </p>
                          <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 text-[10px] rounded font-mono">
                            ID: {student.student_id}
                          </span>
                        </div>

                        {/* Barre de confiance */}
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                confidencePct >= 80 
                                  ? 'bg-emerald-500' 
                                  : confidencePct >= 65 
                                  ? 'bg-blue-500' 
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${confidencePct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                            {confidencePct}%
                          </span>
                        </div>
                      </div>

                      {onToggleStatus && (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(student.student_id, 'present')}
                          title="Marquer comme absent"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Colonne Absents */}
        {(filterMode === 'all' || filterMode === 'absent') && (
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Étudiants Absents ({filteredAbsent.length})
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-400">Non détectés</span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {filteredAbsent.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">Aucun absent ! 100% de présence 🎉</p>
              ) : (
                filteredAbsent.map((student) => (
                  <div
                    key={student.student_id}
                    className="p-3 bg-red-50/60 dark:bg-red-950/20 rounded-xl border border-red-100 dark:border-red-800/60 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {student.name}
                        </p>
                        <span className="px-1.5 py-0.2 bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300 text-[10px] rounded font-mono">
                          ID: {student.student_id}
                        </span>
                      </div>
                      <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">
                        Aucun visage correspondant détecté sur la photo
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="badge-error text-[10px]">
                        Absent
                      </span>
                      {onToggleStatus && (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(student.student_id, 'absent')}
                          title="Marquer manuellement comme présent"
                          className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg transition"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
