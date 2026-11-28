'use client';

import { useEffect, useState, useMemo } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Filter,
  RotateCcw,
  TrendingUp,
  BookOpen,
  Calendar,
  Clock,
  Sparkles
} from 'lucide-react';
import { api, StudentAttendanceRecord } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function StudentAttendance() {
  const { student, user } = useAuth();
  const [records, setRecords] = useState<StudentAttendanceRecord[]>([]);
  const [stats, setStats] = useState({
    totalSessions: 0,
    presentCount: 0,
    absentCount: 0,
    attendanceRate: 0,
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Filtres
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'present' | 'absent'>('all');

  // L'identifiant de l'étudiant connecté
  const studentId = student?.student_id ?? user?.student_id;

  useEffect(() => {
    if (!studentId) {
      setIsLoading(false);
      return;
    }

    let isCurrent = true;
    setIsLoading(true);

    api.getStudentAttendance(studentId)
      .then((data) => {
        if (!isCurrent) return;
        const history = data.attendance_history || [];
        setRecords(history);

        const total = data.total_sessions ?? history.length;
        const present = data.present_count ?? history.filter((r) => r.status === 'present').length;
        const absent = data.absent_count ?? history.filter((r) => r.status === 'absent').length;
        const rate =
          total > 0
            ? (data.attendance_rate ?? Math.round((present / total) * 100))
            : 0;

        setStats({
          totalSessions: total,
          presentCount: present,
          absentCount: absent,
          attendanceRate: rate,
        });
      })
      .catch((loadError: unknown) => {
        if (isCurrent) {
          setError(loadError instanceof Error ? loadError.message : 'Impossible de charger l\'historique');
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [studentId]);

  // Liste unique des matières trouvées dans l'historique
  const uniqueCourses = useMemo(() => {
    const list = records.map((r) => r.course_name).filter(Boolean);
    return Array.from(new Set(list));
  }, [records]);

  // Filtrage réactif des enregistrements
  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      // Filtre matière
      if (selectedCourse !== 'all' && record.course_name !== selectedCourse) {
        return false;
      }
      // Filtre date
      if (selectedDate && !record.session_date.startsWith(selectedDate)) {
        return false;
      }
      // Filtre statut
      if (selectedStatus !== 'all' && record.status !== selectedStatus) {
        return false;
      }
      return true;
    });
  }, [records, selectedCourse, selectedDate, selectedStatus]);

  // Réinitialiser les filtres
  const handleResetFilters = () => {
    setSelectedCourse('all');
    setSelectedDate('');
    setSelectedStatus('all');
  };

  const hasActiveFilters = selectedCourse !== 'all' || selectedDate !== '' || selectedStatus !== 'all';

  // Déterminer la couleur du taux d'assiduité
  const getRateColor = (rate: number) => {
    if (rate >= 85) return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
    if (rate >= 70) return 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800';
    return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800';
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Historique d'assiduité
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Suivi détaillé de vos présences et calcul automatique du taux d'assiduité.
          </p>
        </div>
      </header>

      {/* Message d'erreur éventuel */}
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* ═══ CARTES STATISTIQUES (Taux & Compteurs) ═══ */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Taux d'assiduité global */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Taux d'assiduité
            </span>
            <div className={`p-2 rounded-xl border ${getRateColor(stats.attendanceRate)}`}>
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {stats.attendanceRate}%
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {stats.attendanceRate >= 80 ? 'Bonne assiduité' : 'À surveiller'}
            </span>
          </div>
          {/* Barre de progression */}
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                stats.attendanceRate >= 80 ? 'bg-emerald-500' : stats.attendanceRate >= 70 ? 'bg-amber-500' : 'bg-red-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, stats.attendanceRate))}%` }}
            />
          </div>
        </div>

        {/* Compteur d'absences */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Absences
            </span>
            <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-red-600 dark:text-red-400">
              {stats.absentCount}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {stats.absentCount === 1 ? 'séance manquée' : 'séances manquées'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {stats.absentCount === 0 ? 'Aucune absence constatée' : 'Pensez à justifier vos absences'}
          </p>
        </div>

        {/* Présences validées */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Présences
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
              {stats.presentCount}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              séances validées
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Reconnaissance faciale & validation
          </p>
        </div>

        {/* Total séances */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Séances
            </span>
            <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400 border border-brand-200 dark:border-brand-900/50">
              <CalendarDays className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {stats.totalSessions}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              séances au total
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Historique depuis le début d'année
          </p>
        </div>
      </section>

      {/* ═══ BARRE DE FILTRES (Matière / Date / Statut) ═══ */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Filtrer l'historique</span>
          </div>
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs text-brand-600 hover:text-brand-700 dark:text-brand-400 font-medium cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Réinitialiser</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Filtre Matière */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Matière / Cours
            </label>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="all">Toutes les matières</option>
              {uniqueCourses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          {/* Filtre Date */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date spécifique
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          {/* Filtre Statut */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Statut de présence
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as any)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="all">Tous les statuts ({records.length})</option>
              <option value="present">Présents uniquement ({stats.presentCount})</option>
              <option value="absent">Absents uniquement ({stats.absentCount})</option>
            </select>
          </div>
        </div>
      </section>

      {/* ═══ TABLEAU DE L'HISTORIQUE ═══ */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-xs">
        {isLoading ? (
          <div className="flex min-h-60 flex-col items-center justify-center gap-3 p-8">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-brand-600 border-t-transparent" />
            <p className="text-xs text-slate-500 dark:text-slate-400">Chargement de l'historique...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mb-3">
              <CalendarDays className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
              {hasActiveFilters ? 'Aucune séance ne correspond aux critères' : 'Aucun historique enregistré'}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              {hasActiveFilters
                ? 'Essayez de modifier vos filtres de matière ou de date pour afficher plus de résultats.'
                : 'Les séances apparaîtront ici dès que l\'appel aura été validé par un professeur.'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 dark:bg-brand-950/40 hover:bg-brand-100 transition-colors cursor-pointer"
              >
                Effacer les filtres
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-950/50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Date</th>
                  <th scope="col" className="px-5 py-3.5">Matière / Cours</th>
                  <th scope="col" className="px-5 py-3.5">Classe</th>
                  <th scope="col" className="px-5 py-3.5">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredRecords.map((record) => {
                  const isPresent = record.status === 'present';
                  const StatusIcon = isPresent ? CheckCircle2 : XCircle;

                  // Formatage de la date en français
                  const formattedDate = new Date(record.session_date).toLocaleDateString('fr-FR', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });

                  return (
                    <tr
                      key={record.attendance_id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      {/* Date */}
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          <span>{formattedDate}</span>
                        </div>
                      </td>

                      {/* Cours */}
                      <td className="px-5 py-4 text-slate-700 dark:text-slate-300">
                        <div className="flex items-center gap-2 font-medium">
                          <BookOpen className="w-4 h-4 text-brand-500" />
                          <span>{record.course_name || 'Cours standard'}</span>
                        </div>
                      </td>

                      {/* Classe */}
                      <td className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-medium">
                          {record.class || record.class_name || 'Toute classe'}
                        </span>
                      </td>

                      {/* Statut */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
                            isPresent
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
                          }`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {isPresent ? 'Présent' : 'Absent'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
