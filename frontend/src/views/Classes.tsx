'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  GraduationCap,
  Plus,
  Search,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { api, ClassRecord, Professor, Student } from '../services/api';
import Notification from '../components/Notification';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '../components/ui';

interface FiliereOption {
  code: string;
  name: string;
  note?: string | null;
  years: Array<{ value: string; label: string }>;
}

type AssignmentTarget = {
  classId: number;
  kind: 'students' | 'professors';
};

const inputClass =
  'h-10 rounded border-[#dbe4f1] bg-white shadow-none focus-visible:ring-[#234c9e]/20 dark:border-[#28384e] dark:bg-[#080d17]';

export default function Classes() {
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [filieres, setFilieres] = useState<FiliereOption[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [professors, setProfessors] = useState<Professor[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [assignmentTarget, setAssignmentTarget] = useState<AssignmentTarget | null>(null);
  const [selectedFiliereCode, setSelectedFiliereCode] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [term, setTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [directoryError, setDirectoryError] = useState('');
  const [classError, setClassError] = useState('');
  const [assignmentError, setAssignmentError] = useState('');
  const [isSavingClass, setIsSavingClass] = useState(false);
  const [isSavingAssignments, setIsSavingAssignments] = useState(false);

  useEffect(() => {
    const loadDirectory = async () => {
      try {
        const [studentResponse, professorResponse, classResponse, optionsResponse] = await Promise.all([
          api.getAllStudents(),
          api.getAllProfessors(),
          api.getClasses(),
          api.getClassOptions(),
        ]);
        setStudents(studentResponse.students);
        setProfessors(professorResponse.professors);
        setClasses(classResponse.classes);
        setFilieres(optionsResponse.filieres);
      } catch (error) {
        setDirectoryError(
          error instanceof Error ? error.message : 'Could not load students and professors.'
        );
      }
    };

    void loadDirectory();
  }, []);

  const filteredClasses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return classes;
    return classes.filter((classGroup) =>
      `${classGroup.name} ${classGroup.code} ${classGroup.term}`.toLowerCase().includes(query)
    );
  }, [classes, searchTerm]);

  const selectedFiliere = filieres.find(
    (filiere) => filiere.code === selectedFiliereCode
  );

  const handleCreateClass = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFiliere || !selectedYear) return;
    setClassError('');
    setIsSavingClass(true);

    try {
      const response = await api.createClass({
        filiere_code: selectedFiliere.code,
        year: selectedYear,
        term: term.trim(),
      });
      setClasses((current) => [...current, response.class]);
      setSelectedFiliereCode('');
      setSelectedYear('');
      setTerm('');
      setShowCreateDialog(false);
    } catch (error) {
      setClassError(error instanceof Error ? error.message : 'Failed to create class.');
    } finally {
      setIsSavingClass(false);
    }
  };

  const openAssignments = (classGroup: ClassRecord, kind: AssignmentTarget['kind']) => {
    setAssignmentTarget({ classId: classGroup.id, kind });
    setSelectedIds(kind === 'students' ? classGroup.student_ids : classGroup.professor_ids);
    setAssignmentError('');
  };

  const saveAssignments = async () => {
    if (!assignmentTarget) return;
    const selectedClass = classes.find((item) => item.id === assignmentTarget.classId);
    if (!selectedClass) return;

    setAssignmentError('');
    setIsSavingAssignments(true);
    try {
      const response = await api.updateClassAssignments(assignmentTarget.classId, {
        student_ids:
          assignmentTarget.kind === 'students' ? selectedIds : selectedClass.student_ids,
        professor_ids:
          assignmentTarget.kind === 'professors' ? selectedIds : selectedClass.professor_ids,
      });
      const [classResponse, studentResponse] = await Promise.all([
        api.getClasses(),
        api.getAllStudents(),
      ]);
      setClasses(classResponse.classes);
      setStudents(studentResponse.students);
      setAssignmentTarget(null);
      return response.class;
    } catch (error) {
      setAssignmentError(
        error instanceof Error ? error.message : 'Failed to save class assignments.'
      );
    } finally {
      setIsSavingAssignments(false);
    }
  };

  const assignmentClass = classes.find((classGroup) => classGroup.id === assignmentTarget?.classId);
  const assignmentPeople =
    assignmentTarget?.kind === 'students' ? students : professors;
  const assignmentHeading =
    assignmentTarget?.kind === 'students' ? 'Add students' : 'Assign professors';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <section className="flex flex-col gap-4 border-b border-[#dbe4f1] pb-5 dark:border-[#28384e] sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
            Academic Cohorts
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
            Classes
          </h1>
          <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
            Organize students and professors into teaching groups.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setShowCreateDialog(true)}
          className="h-10 rounded bg-[#234c9e] px-4 text-white shadow-none hover:bg-[#152740]"
        >
          <Plus className="mr-2 h-4 w-4" />
          Create class
        </Button>
      </section>

      {directoryError && (
        <Notification type="error" message={directoryError} />
      )}

      <Card className="overflow-hidden rounded-md border-[#dbe4f1] shadow-none dark:border-[#28384e]">
        <CardContent className="border-b border-[#dbe4f1] bg-[#fafaf8] p-4 dark:border-[#28384e] dark:bg-[#0c1423]">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e848a]" />
            <Input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by class name, code, or term..."
              aria-label="Search classes"
              className={`${inputClass} pl-9`}
            />
          </div>
        </CardContent>

        {filteredClasses.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded bg-[#ecf3ff] text-[#234c9e] dark:bg-[#234c9e]/30 dark:text-blue-300">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2 className="font-serif text-lg font-semibold text-[#1a1c1b] dark:text-white">
              {classes.length === 0 ? 'No classes yet' : 'No matching classes'}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-[#5a6065] dark:text-slate-400">
              {classes.length === 0
                ? 'Create your first class, then add students and assign one or more professors.'
                : 'Try another search, or create a new class.'}
            </p>
            {classes.length === 0 && (
              <Button
                type="button"
                onClick={() => setShowCreateDialog(true)}
                className="mt-5 rounded bg-[#234c9e] text-white hover:bg-[#152740]"
              >
                <Plus className="mr-2 h-4 w-4" />
                Create your first class
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredClasses.map((classGroup) => {
              const assignedStudents = students.filter((student) =>
                classGroup.student_ids.includes(student.student_id)
              );
              const assignedProfessors = professors.filter((professor) =>
                classGroup.professor_ids.includes(professor.professor_id)
              );

              return (
                <article
                  key={classGroup.id}
                  className="rounded-xl border border-[#dbe4f1] bg-white shadow-sm p-5 transition-colors hover:border-[#234c9e]/40 dark:border-[#28384e] dark:bg-[#101a2b]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#ecf3ff] text-[#234c9e] dark:bg-[#234c9e]/30 dark:text-blue-300">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">
                          {classGroup.name}
                        </h2>
                        <p className="text-xs font-medium text-[#5a6065] dark:text-slate-400">
                          {classGroup.code} · {classGroup.filiere_code}
                        </p>
                      </div>
                    </div>
                    {classGroup.term && (
                      <Badge variant="outline" className="rounded text-[11px] tabular-nums">
                        {classGroup.term}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-3 line-clamp-2 text-xs text-[#7e848a] dark:text-slate-400">
                    {classGroup.filiere_name} · {classGroup.year}
                    {classGroup.filiere_code === 'DEIS' && ' · Taught entirely in English'}
                  </p>

                  <div className="mt-5 space-y-3 border-t border-[#dbe4f1] pt-4 dark:border-[#28384e]">
                    <div className="flex items-center justify-between text-xs text-[#5a6065] dark:text-slate-400">
                      <p className="flex items-center gap-2 font-medium">
                        <Users className="h-4 w-4" />
                        Students assigned
                      </p>
                      <span className="font-semibold tabular-nums text-[#1a1c1b] dark:text-white">
                        {assignedStudents.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#5a6065] dark:text-slate-400">
                      <p className="flex items-center gap-2 font-medium">
                        <GraduationCap className="h-4 w-4" />
                        Professors assigned
                      </p>
                      <span className="font-semibold tabular-nums text-[#1a1c1b] dark:text-white">
                        {assignedProfessors.length}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openAssignments(classGroup, 'students')}
                      className="rounded border-[#dbe4f1] dark:border-[#28384e]"
                    >
                      <UserRound className="mr-2 h-4 w-4" />
                      Add students
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openAssignments(classGroup, 'professors')}
                      className="rounded border-[#dbe4f1] dark:border-[#28384e]"
                    >
                      <GraduationCap className="mr-2 h-4 w-4" />
                      Assign staff
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      <Dialog
        open={showCreateDialog}
        onOpenChange={(open) => {
          setShowCreateDialog(open);
          if (!open) setClassError('');
        }}
      >
        <DialogContent className="border-[#dbe4f1] dark:border-[#28384e] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Create a class</DialogTitle>
            <DialogDescription>
              Set up a class group. You can add students and professors afterward.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateClass} className="space-y-4">
            {classError && (
              <Notification type="error" message={classError} />
            )}
            <div>
              <label htmlFor="class-filiere" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                Program *
              </label>
              <select
                id="class-filiere"
                value={selectedFiliereCode}
                onChange={(event) => {
                  setSelectedFiliereCode(event.target.value);
                  setSelectedYear('');
                }}
                className={`${inputClass} w-full rounded border px-3 text-sm`}
                required
              >
                <option value="">Select a program</option>
                {filieres.map((filiere) => (
                  <option key={filiere.code} value={filiere.code}>
                    {filiere.code} — {filiere.name}
                    {filiere.note ? ` (${filiere.note})` : ''}
                  </option>
                ))}
              </select>
            </div>
            {selectedFiliere && (
              <div>
                <label htmlFor="class-year" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                  Class *
                </label>
                <select
                  id="class-year"
                  value={selectedYear}
                  onChange={(event) => setSelectedYear(event.target.value)}
                  className={`${inputClass} w-full rounded border px-3 text-sm`}
                  required
                >
                  <option value="">Select a class</option>
                  {selectedFiliere.years.map((year) => (
                    <option key={year.value} value={year.value}>
                      {year.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {selectedFiliere?.note && (
              <p className="text-xs text-[#7e848a] dark:text-slate-400">
                {selectedFiliere.note}
              </p>
            )}
            <div>
              <label htmlFor="class-term" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                Academic term / year
              </label>
              <Input
                id="class-term"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="e.g. 2026–2027"
                className={inputClass}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateDialog(false)}
                disabled={isSavingClass}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSavingClass}
                className="bg-[#234c9e] text-white hover:bg-[#152740]"
              >
                {isSavingClass ? 'Creating...' : <><Plus className="mr-2 h-4 w-4" />Create class</>}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={assignmentTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAssignmentTarget(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto border-[#dbe4f1] dark:border-[#28384e] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">{assignmentHeading}</DialogTitle>
            <DialogDescription>
              {assignmentClass
                ? `Choose ${assignmentTarget?.kind === 'students' ? 'students for' : 'professors for'} ${assignmentClass.name}.`
                : 'Choose people to assign to this class.'}
            </DialogDescription>
          </DialogHeader>

          {assignmentError && (
            <Notification type="error" message={assignmentError} />
          )}
          {assignmentTarget?.kind === 'students' && (
            <p className="text-xs text-[#5a6065] dark:text-slate-400">
              Select one or more students to assign to this class. Selecting a student already assigned elsewhere moves them to this class.
            </p>
          )}

          {assignmentPeople.length === 0 ? (
            <div className="rounded border border-dashed border-[#c8c8c2] p-6 text-center text-sm text-[#5a6065] dark:border-[#28384e] dark:text-slate-400">
              {assignmentTarget?.kind === 'students'
                ? 'No students are registered yet.'
                : 'No professors are registered yet.'}
            </div>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {assignmentTarget?.kind === 'students' && (
                <div className="flex items-center justify-between pb-1">
                  <span className="text-xs text-[#5a6065] dark:text-slate-400 tabular-nums">
                    {selectedIds.length} selected
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedIds([])}
                    disabled={selectedIds.length === 0}
                  >
                    Clear all
                  </Button>
                </div>
              )}
              {assignmentPeople.map((person) => {
                const id =
                  assignmentTarget?.kind === 'students'
                    ? (person as Student).student_id
                    : (person as Professor).professor_id;
                const label =
                  assignmentTarget?.kind === 'students'
                    ? (person as Student).name
                    : (person as Professor).professor_name;
                const detail =
                  assignmentTarget?.kind === 'students'
                    ? `${(person as Student).email} · ${(person as Student).class || 'No class'}`
                    : `${(person as Professor).email} · ${(person as Professor).department || 'No department'}`;
                const checked = selectedIds.includes(id);

                return (
                  <label
                    key={id}
                    className="flex cursor-pointer items-center gap-3 rounded border border-[#dbe4f1] p-3 hover:bg-[#fafaf8] dark:border-[#28384e] dark:hover:bg-[#19273c]/60"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedIds((current) =>
                          checked
                            ? current.filter((selectedId) => selectedId !== id)
                            : [...current, id]
                        )
                      }
                      className="h-4 w-4 rounded border-[#c8c8c2] text-[#234c9e] focus:ring-[#234c9e]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#1a1c1b] dark:text-white">
                        {label}
                      </p>
                      <p className="truncate text-xs text-[#5a6065] dark:text-slate-400">{detail}</p>
                    </div>
                    {checked && <Check className="h-4 w-4 text-[#234c9e] dark:text-blue-400" />}
                  </label>
                );
              })}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignmentTarget(null)}
              disabled={isSavingAssignments}
            >
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button
              type="button"
              onClick={saveAssignments}
              disabled={isSavingAssignments}
              className="bg-[#234c9e] text-white hover:bg-[#152740]"
            >
              {isSavingAssignments ? 'Saving...' : 'Save selection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
