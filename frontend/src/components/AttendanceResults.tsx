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
      <div className="p-4 rounded-md bg-[#f2f7f4] dark:bg-emerald-950/20 border border-[#2f6b4f]/30 dark:border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-white/80 dark:bg-emerald-900/40 text-[#2f6b4f] dark:text-emerald-400 border border-[#2f6b4f]/20 flex items-center justify-center flex-shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-serif text-sm font-bold text-[#1a1c1b] dark:text-white">
                Présences Enregistrées en Base de Données
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#2f6b4f] text-white">
                PERSISTÉ
              </span>
            </div>
            <p className="text-xs text-[#5a6065] dark:text-slate-400 mt-0.5 tabular-nums">
              Session n° <span className="font-semibold text-[#1a1c1b] dark:text-slate-200">#{results.session_id}</span> validée • Données synchronisées avec MySQL
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-[#2f6b4f] dark:text-emerald-400 bg-white dark:bg-[#1b1f24] px-3 py-1.5 rounded border border-[#2f6b4f]/30 dark:border-emerald-800/60 w-fit">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Reconnaissance InsightFace active</span>
        </div>
      </div>

      {/* ── RÉSUMÉ CHIFFRÉ ── */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">
            Bilan de la séance
          </h2>
          <div className="flex items-center gap-1.5 bg-[#f2f5f8] dark:bg-[#1f3a5f]/20 px-3 py-1.5 rounded border border-[#1f3a5f]/20 dark:border-[#2c3138]">
            <TrendingUp className="h-4 w-4 text-[#1f3a5f] dark:text-blue-400" />
            <span className="text-xs font-semibold text-[#1f3a5f] dark:text-blue-300 tabular-nums">
              {attendanceRate}% de présence
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#fafaf8] dark:bg-[#14171a] rounded p-3.5 border border-[#e2e2de] dark:border-[#2c3138]">
            <div className="flex items-center gap-2 mb-1">
              <Users className="h-4 w-4 text-[#5a6065] dark:text-slate-400" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-400">Total Inscrits</p>
            </div>
            <p className="font-serif text-2xl font-bold text-[#1a1c1b] dark:text-white tabular-nums">
              {results.total_students}
            </p>
          </div>

          <div className="bg-[#f2f7f4] dark:bg-emerald-950/20 rounded p-3.5 border border-[#2f6b4f]/30 dark:border-emerald-800">
            <div className="flex items-center gap-2 mb-1">
              <UserCheck className="h-4 w-4 text-[#2f6b4f] dark:text-emerald-400" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#2f6b4f] dark:text-emerald-400">Présents Détectés</p>
            </div>
            <p className="font-serif text-2xl font-bold text-[#2f6b4f] dark:text-emerald-400 tabular-nums">
              {results.present}
            </p>
          </div>

          <div className="bg-[#faf2f2] dark:bg-rose-950/20 rounded p-3.5 border border-[#9b2c2c]/30 dark:border-rose-800">
            <div className="flex items-center gap-2 mb-1">
              <UserX className="h-4 w-4 text-[#9b2c2c] dark:text-rose-400" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#9b2c2c] dark:text-rose-400">Absents Marqués</p>
            </div>
            <p className="font-serif text-2xl font-bold text-[#9b2c2c] dark:text-rose-400 tabular-nums">
              {results.absent}
            </p>
          </div>
        </div>
      </div>

      {/* ── BARRE DE RECHERCHE ET FILTRES ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7e848a]" />
          <input
            type="text"
            placeholder="Rechercher un étudiant..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field pl-9 py-2 text-xs"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#fafaf8] dark:bg-[#181b1f] border border-[#e2e2de] dark:border-[#2c3138] rounded w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded text-xs font-medium transition tabular-nums ${
              filterMode === 'all'
                ? 'bg-white dark:bg-[#232830] text-[#1a1c1b] dark:text-white border border-[#e2e2de] dark:border-[#2c3138]'
                : 'text-[#5a6065] hover:text-[#1a1c1b] dark:hover:text-slate-300'
            }`}
          >
            Tous ({results.total_students})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('present')}
            className={`px-3 py-1.5 rounded text-xs font-medium transition tabular-nums ${
              filterMode === 'present'
                ? 'bg-white dark:bg-[#232830] text-[#2f6b4f] dark:text-emerald-400 border border-[#2f6b4f]/30 dark:border-emerald-800'
                : 'text-[#5a6065] hover:text-[#1a1c1b] dark:hover:text-slate-300'
            }`}
          >
            Présents ({results.present})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('absent')}
            className={`px-3 py-1.5 rounded text-xs font-medium transition tabular-nums ${
              filterMode === 'absent'
                ? 'bg-white dark:bg-[#232830] text-[#9b2c2c] dark:text-rose-400 border border-[#9b2c2c]/30 dark:border-rose-800'
                : 'text-[#5a6065] hover:text-[#1a1c1b] dark:hover:text-slate-300'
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
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#e2e2de] dark:border-[#2c3138]">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-[#2f6b4f] dark:text-emerald-400" />
                <h3 className="font-serif text-sm font-semibold text-[#1a1c1b] dark:text-white tabular-nums">
                  Étudiants Présents ({filteredPresent.length})
                </h3>
              </div>
              <span className="text-[11px] font-medium text-[#7e848a]">Score de similarité</span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {filteredPresent.length === 0 ? (
                <p className="text-xs text-[#7e848a] text-center py-6">Aucun étudiant dans cette sélection</p>
              ) : (
                filteredPresent.map((student) => {
                  const confidencePct = Math.round((student.confidence || 1) * 100);

                  return (
                    <div
                      key={student.student_id}
                      className="p-3 bg-[#f2f7f4] dark:bg-emerald-950/20 rounded border border-[#2f6b4f]/25 dark:border-emerald-800/60 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-[#1a1c1b] dark:text-white truncate">
                            {student.name}
                          </p>
                          <span className="px-1.5 py-0.5 bg-white/80 text-[#2f6b4f] border border-[#2f6b4f]/20 dark:bg-emerald-900/50 dark:text-emerald-300 text-[10px] rounded font-mono tabular-nums">
                            ID: {student.student_id}
                          </span>
                        </div>

                        {/* Barre de confiance */}
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-[#e2e2de] dark:bg-[#232830] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                confidencePct >= 80
                                  ? 'bg-[#2f6b4f]'
                                  : confidencePct >= 65
                                  ? 'bg-[#1f3a5f]'
                                  : 'bg-[#8a6d1d]'
                              }`}
                              style={{ width: `${confidencePct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-[#2f6b4f] dark:text-emerald-400 font-mono tabular-nums">
                            {confidencePct}%
                          </span>
                        </div>
                      </div>

                      {onToggleStatus && (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(student.student_id, 'present')}
                          title="Marquer comme absent"
                          className="p-1.5 text-[#5a6065] hover:text-[#9b2c2c] hover:bg-[#faf2f2] dark:hover:bg-rose-950/30 rounded transition"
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
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#e2e2de] dark:border-[#2c3138]">
              <div className="flex items-center gap-2">
                <XCircle className="h-4 w-4 text-[#9b2c2c] dark:text-rose-400" />
                <h3 className="font-serif text-sm font-semibold text-[#1a1c1b] dark:text-white tabular-nums">
                  Étudiants Absents ({filteredAbsent.length})
                </h3>
              </div>
              <span className="text-[11px] font-medium text-[#7e848a]">Non détectés</span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {filteredAbsent.length === 0 ? (
                <p className="text-xs text-[#7e848a] text-center py-6">Aucun absent ! 100% de présence 🎉</p>
              ) : (
                filteredAbsent.map((student) => (
                  <div
                    key={student.student_id}
                    className="p-3 bg-[#faf2f2] dark:bg-rose-950/20 rounded border border-[#9b2c2c]/25 dark:border-rose-800/60 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-[#1a1c1b] dark:text-white truncate">
                          {student.name}
                        </p>
                        <span className="px-1.5 py-0.5 bg-white/80 text-[#9b2c2c] border border-[#9b2c2c]/20 dark:bg-rose-900/50 dark:text-rose-300 text-[10px] rounded font-mono tabular-nums">
                          ID: {student.student_id}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9b2c2c] dark:text-rose-400 mt-1">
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
                          className="p-1.5 text-[#5a6065] hover:text-[#2f6b4f] hover:bg-[#f2f7f4] dark:hover:bg-emerald-950/30 rounded transition"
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
