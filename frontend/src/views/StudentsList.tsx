'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Search,
  Filter,
  Pencil,
  User,
  Mail,
  Calendar,
  Users,
  Plus,
  Camera,
  GraduationCap,
  Trash2,
  Clock,
  TrendingUp,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  AlertCircle,
  X,
} from 'lucide-react';
import { api, ClassRecord, Student } from '../services/api';
import Notification from '../components/Notification';
import FileUpload from '../components/FileUpload';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui';


const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ');

function ModalErrorAlert({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded border border-[#9b2c2c]/30 bg-[#faf2f2] p-3.5 text-sm font-medium text-[#9b2c2c] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9b2c2c] dark:text-rose-400" />
      <div className="flex-1">{message}</div>
      <button
        type="button"
        onClick={onClose}
        className="rounded p-0.5 text-[#9b2c2c] hover:bg-[#9b2c2c]/10 dark:text-rose-400 dark:hover:bg-rose-900/50"
        aria-label="Dismiss error message"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function StudentClassSelect({
  id,
  value,
  onChange,
  classes,
  isLoading,
  error,
  onRetry,
  required = false,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  classes: ClassRecord[];
  isLoading: boolean;
  error: string;
  onRetry: () => void;
  required?: boolean;
  className: string;
}) {
  const isEmpty = !isLoading && !error && classes.length === 0;
  const placeholderLabel = isLoading
    ? 'Loading classes...'
    : error
      ? 'Could not load classes'
      : isEmpty
        ? 'No classes available'
        : required
          ? 'Select a class'
          : 'No class';

  return (
    <div className="min-w-0 sm:col-span-2">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300"
      >
        {required ? 'Class *' : 'Class'}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(className, 'w-full min-w-0 pl-3')}
        required={required}
        disabled={isLoading || !!error || isEmpty}
      >
        <option value="">{placeholderLabel}</option>
        {classes.map((classRecord) => (
          <option key={classRecord.id} value={classRecord.id}>
            {classRecord.code} — {classRecord.name}
            {classRecord.term ? ` (${classRecord.term})` : ''}
          </option>
        ))}
      </select>
      {error && (
        <div role="alert" className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#9b2c2c] dark:text-rose-400">
          <span>Failed to load classes: {error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 font-medium underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}
      {isEmpty && (
        <p className="mt-1.5 text-xs text-[#8a6d1d] dark:text-amber-300">
          No classes found yet. Create a class first on the{' '}
          <Link href="/admin/classes" className="font-semibold underline hover:no-underline">
            Classes page
          </Link>
          .
        </p>
      )}
    </div>
  );
}

export default function StudentsList() {
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [currentEditingStudent, setCurrentEditingStudent] = useState<Student | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [studentToClearProfiles, setStudentToClearProfiles] = useState<Student | null>(null);
  const [photoUploadResetKey, setPhotoUploadResetKey] = useState(0);
  const [addPhotoResetKey, setAddPhotoResetKey] = useState(0);
  const [addError, setAddError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  // Historique complet pour la modale
  const [historyStudent, setHistoryStudent] = useState<Student | null>(null);
  const [historyRecords, setHistoryRecords] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyStats, setHistoryStats] = useState({ total: 0, present: 0, absent: 0, rate: 100 });
  const [historyCourseFilter, setHistoryCourseFilter] = useState('all');
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | 'present' | 'absent'>('all');
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [classOptionsError, setClassOptionsError] = useState('');
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);
  const [photos, setPhotos] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingStudentId, setDeletingStudentId] = useState<number | null>(null);
  const [clearingProfilesStudentId, setClearingProfilesStudentId] = useState<number | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    loadStudents();
    loadClassOptions();
  }, []);

  useEffect(() => {
    filterStudents();
  }, [searchTerm, classFilter, students]);

  const loadStudents = async () => {
    setIsLoading(true);
    try {
      const response = await api.getAllStudents();
      if (response.success) {
        setAllStudents(response.students);
        setStudents(response.students);
        setFilteredStudents(response.students);
      } else {
        setNotification({
          type: 'error',
          message: 'Erreur lors du chargement des etudiants',
        });
      }
    } catch (error) {
      setNotification({
        type: 'error',
        message: error instanceof Error ? error.message : 'Erreur de connexion au serveur',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadClassOptions = async () => {
    setIsLoadingClasses(true);
    try {
      const response = await api.getClasses();
      if (!response.success) {
        throw new Error('Failed to load classes');
      }
      setClasses(response.classes);
      setClassOptionsError('');
    } catch (error) {
      setClassOptionsError(error instanceof Error ? error.message : 'Failed to load classes');
    } finally {
      setIsLoadingClasses(false);
    }
  };

  const loadStudentsByClass = async (className: string) => {
    if (!className) {
      setStudents(allStudents);
      setFilteredStudents(allStudents);
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.getStudentsByClass(className);
      if (response.success) {
        setStudents(response.students);
        setFilteredStudents(response.students);
      } else {
        setNotification({
          type: 'error',
          message: 'Erreur lors du filtrage par classe',
        });
      }
    } catch (error) {
      setNotification({
        type: 'error',
        message: error instanceof Error ? error.message : 'Erreur de connexion au serveur',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filterStudents = () => {
    let filtered = students;

    if (searchTerm) {
      filtered = filtered.filter(
        (student) =>
          student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          student.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredStudents(filtered);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      setAddError('Please fill in all required fields (full name, email address, and initial password).');
      return;
    }

    if (classes.length === 0) {
      setAddError('No classes exist yet. Please create a class on the Classes page first.');
      return;
    }

    if (!selectedClassId) {
      setAddError('Please select a class for the student.');
      return;
    }

    if (photos.length === 0) {
      setAddError('No face photos uploaded. Please select 1 to 5 clear face photos before saving.');
      return;
    }

    setIsSubmitting(true);
    setAddError(null);
    setNotification(null);

    try {
      const data = new FormData();
      data.append('name', formData.name.trim());
      data.append('email', formData.email.trim());
      data.append('password', formData.password);
      if (selectedClassId) {
        data.append('class_id', selectedClassId);
      }
      photos.forEach((photo) => {
        data.append('photos', photo);
      });

      const response = await api.registerStudent(data);

      if (response.success) {
        setNotification({
          type: 'success',
          message: `Student registered successfully! (${response.photos_analyzed} photo(s) analyzed; ${response.duplicates_skipped ?? 0} exact duplicate(s) skipped)`,
        });
        setShowAddForm(false);
        setFormData({ name: '', email: '', password: '' });
        setSelectedClassId('');
        setPhotos([]);
        setAddError(null);
        setAddPhotoResetKey((value) => value + 1);
        await Promise.all([loadStudents(), loadClassOptions()]);
      } else {
        setAddError(response.message || 'Failed to register student.');
      }
    } catch (error) {
      setAddError(
        error instanceof Error ? error.message : 'Unable to reach the server. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentEditingStudent) {
      return;
    }

    if (!currentEditingStudent.name.trim() || !currentEditingStudent.email.trim()) {
      setEditError('Full name and email address are required.');
      return;
    }

    setIsSubmitting(true);
    setEditError(null);
    setNotification(null);

    try {
      let response: {
        success: boolean;
        message?: string;
        photos_added?: number;
        duplicates_skipped?: number;
      };
      if (photos.length > 0) {
        const data = new FormData();
        data.append('name', currentEditingStudent.name.trim());
        data.append('email', currentEditingStudent.email.trim());
        if (!isLoadingClasses && !classOptionsError) {
          data.append('class_id', selectedClassId);
        }
        photos.forEach((photo) => data.append('photos', photo));
        response = await api.updateStudentWithPhotos(
          currentEditingStudent.student_id,
          data
        );
      } else {
        response = await api.updateStudent({
          ...currentEditingStudent,
          name: currentEditingStudent.name.trim(),
          email: currentEditingStudent.email.trim(),
          ...(!isLoadingClasses && !classOptionsError
            ? { class_id: selectedClassId ? Number(selectedClassId) : null }
            : {}),
        });
      }

      if (!response.success) {
        throw new Error(response.message || 'Failed to update student');
      }

      const photoSummary =
        response.photos_added !== undefined
          ? ` ${response.photos_added} added; ${response.duplicates_skipped ?? 0} duplicate ${
              response.duplicates_skipped === 1 ? 'face was' : 'faces were'
            } skipped.`
          : '';
      setNotification({
        type: 'success',
        message: `Student updated successfully.${photoSummary}`,
      });
      setShowEditForm(false);
      setCurrentEditingStudent(null);
      setSelectedClassId('');
      setPhotos([]);
      setEditError(null);
      setPhotoUploadResetKey((value) => value + 1);
      await loadStudents();
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Failed to update student');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenHistory = async (targetStudent: Student) => {
    setHistoryStudent(targetStudent);
    setHistoryLoading(true);
    setHistoryCourseFilter('all');
    setHistoryDateFilter('');
    setHistoryStatusFilter('all');

    try {
      const data: any = await api.getStudentAttendance(targetStudent.student_id);
      const history = data.attendance_history || [];
      setHistoryRecords(history);

      const total = data.total_sessions ?? history.length;
      const present = data.present_count ?? history.filter((r: any) => r.status === 'present').length;
      const absent = data.absent_count ?? history.filter((r: any) => r.status === 'absent').length;
      const rate = data.attendance_rate ?? (total > 0 ? Math.round((present / total) * 100) : 100);

      setHistoryStats({
        total,
        present,
        absent,
        rate,
      });
    } catch (err) {
      console.error("Erreur chargement historique:", err);
      setHistoryRecords([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDeleteStudent = async (student: Student) => {
    setDeletingStudentId(student.student_id);
    setNotification(null);

    try {
      const response = await api.deleteStudent(student.student_id);
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete student');
      }

      setNotification({
        type: 'success',
        message: response.message || 'Student deleted successfully.',
      });

      if (classFilter) {
        await loadStudentsByClass(classFilter);
      } else {
        await loadStudents();
      }
      setStudentToDelete(null);
    } catch (error) {
      setNotification({
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to delete student',
      });
    } finally {
      setDeletingStudentId(null);
      setStudentToDelete(null);
    }
  };

  const handleClearFaceProfiles = async (student: Student) => {
    setClearingProfilesStudentId(student.student_id);
    setNotification(null);

    try {
      const response = await api.clearStudentFaceProfiles(student.student_id);
      setNotification({
        type: 'success',
        message: `${response.photos_cleared} face profile${response.photos_cleared === 1 ? '' : 's'} cleared for ${student.name}.`,
      });
      setStudentToClearProfiles(null);
      setCurrentEditingStudent((currentStudent) =>
        currentStudent?.student_id === student.student_id
          ? { ...currentStudent, photos_count: 0 }
          : currentStudent
      );
      setPhotos([]);
      setPhotoUploadResetKey((key) => key + 1);
      await loadStudents();
    } catch (error) {
      setNotification({
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to clear student face profiles',
      });
    } finally {
      setClearingProfilesStudentId(null);
    }
  };

  const uniqueClasses = Array.from(new Set(allStudents.map((s) => s.class).filter(Boolean)));
  const remainingPhotoSlots = currentEditingStudent
    ? Math.max(0, 5 - (currentEditingStudent.photos_count ?? 0))
    : 5;

  const inputClass =
    'h-10 rounded border-[#e2e2de] bg-white pl-9 shadow-none focus-visible:ring-[#1f3a5f]/20 dark:border-[#2c3138] dark:bg-[#14171a]';

  return (
    <>
    <Dialog
      open={showAddForm}
      onOpenChange={(open) => {
        setShowAddForm(open);
        setAddError(null);
        if (!open) {
          setFormData({ name: '', email: '', password: '' });
          setSelectedClassId('');
          setPhotos([]);
          setAddPhotoResetKey((value) => value + 1);
        }
      }}
    >
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6 py-2"
      >
      <motion.section variants={itemVariants}>
        <div className="flex flex-col gap-5 border-b border-[#e2e2de] pb-5 dark:border-[#2c3138] sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
              Student Registry
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
              Students
            </h1>
            <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
              View and manage student records.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setAddError(null);
              if (classes.length === 0 || classOptionsError) {
                void loadClassOptions();
              }
              setShowAddForm(true);
            }}
            className="h-10 shrink-0 rounded bg-[#1f3a5f] px-4 text-white shadow-none hover:bg-[#152740]"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add student
          </Button>
        </div>
      </motion.section>
      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      <motion.section variants={itemVariants} className="grid gap-3 sm:grid-cols-2">
        <Card className="rounded-md border-[#e2e2de] shadow-none dark:border-[#2c3138]">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-[#f2f5f8] text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
                Registered students
              </p>
              <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-[#1a1c1b] dark:text-white">
                {allStudents.length}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md border-[#e2e2de] shadow-none dark:border-[#2c3138]">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-[#f2f5f8] text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">
                Classes
              </p>
              <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-[#1a1c1b] dark:text-white">
                {uniqueClasses.length}
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.section>

      <motion.section variants={itemVariants}>
        <Card className="overflow-hidden rounded-md border-[#e2e2de] shadow-none dark:border-[#2c3138]">
          <CardHeader className="grid grid-cols-1 gap-3 border-b border-[#e2e2de] bg-[#fafaf8] p-4 dark:border-[#2c3138] dark:bg-[#181b1f] sm:grid-cols-[minmax(0,1fr)_220px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e848a]" />
              <Input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search students..."
                aria-label="Search students by name or email"
                className={inputClass}
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e848a]" />
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  loadStudentsByClass(e.target.value);
                }}
                aria-label="Filter by class"
                className={cn(inputClass, 'w-full appearance-none pr-8 text-sm')}
              >
                <option value="">Filter by class</option>
                {uniqueClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>

          {isLoading && allStudents.length === 0 ? (
            <CardContent className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1f3a5f] border-t-transparent" />
              <p className="text-sm text-[#5a6065] dark:text-slate-400">Loading students...</p>
            </CardContent>
          ) : filteredStudents.length === 0 ? (
            <CardContent className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded bg-[#efefec] dark:bg-[#232830]">
                <User className="h-5 w-5 text-[#5a6065]" />
              </div>
              <p className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">
                No students found
              </p>
              <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
                Try another search or class filter.
              </p>
            </CardContent>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-[#e2e2de] bg-[#fafaf8] hover:bg-[#fafaf8] dark:border-[#2c3138] dark:bg-[#181b1f] dark:hover:bg-[#181b1f]">
                  {['ID', 'Name', 'Email', 'Class', 'Date', 'Actions'].map((heading) => (
                    <TableHead
                      key={heading}
                      className="px-5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400"
                    >
                      {heading}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => (
                  <TableRow
                    key={student.student_id}
                    className="border-[#e2e2de] transition-colors hover:bg-[#fafaf8] dark:border-[#2c3138] dark:hover:bg-[#232830]/50"
                  >
                    <TableCell className="px-5 py-4 font-mono text-xs text-[#7e848a] dark:text-slate-400 tabular-nums">
                      {student.student_id}
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <div className="flex min-w-40 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#f2f5f8] text-xs font-semibold text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
                          {student.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-[#1a1c1b] dark:text-white">{student.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-sm text-[#5a6065] dark:text-slate-300">
                      <span className="inline-flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-[#7e848a]" />
                        {student.email}
                      </span>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <Badge variant="outline" className="rounded border-[#1f3a5f]/20 bg-[#f2f5f8] font-medium text-[#1f3a5f] dark:border-[#2c3138] dark:bg-[#1f3a5f]/20 dark:text-blue-300">
                        {student.class || 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-sm text-[#5a6065] dark:text-slate-400 tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-[#7e848a]" />
                        {new Date(student.created_at).toLocaleDateString('fr-FR')}
                      </span>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenHistory(student)}
                          aria-label={`Historique de ${student.name}`}
                          className="h-8 rounded px-2.5 text-[#5a6065] hover:bg-[#f2f7f4] hover:text-[#2f6b4f] dark:text-slate-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                        >
                          <Clock className="mr-1.5 h-3.5 w-3.5" />
                          Historique
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPhotos([]);
                            setEditError(null);
                            setPhotoUploadResetKey((value) => value + 1);
                            setCurrentEditingStudent(student);
                            setSelectedClassId(
                              String(classes.find((classRecord) => classRecord.code === student.class)?.id ?? '')
                            );
                            setShowEditForm(true);
                          }}
                          aria-label={`Edit ${student.name}`}
                          className="h-8 rounded px-2.5 text-[#5a6065] hover:bg-[#f2f5f8] hover:text-[#1f3a5f] dark:text-slate-300 dark:hover:bg-[#1f3a5f]/30 dark:hover:text-blue-300"
                        >
                          <Pencil className="mr-1.5 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setStudentToDelete(student)}
                          disabled={deletingStudentId === student.student_id}
                          aria-label={`Delete ${student.name}`}
                          className="h-8 rounded px-2.5 text-[#5a6065] hover:bg-[#faf2f2] hover:text-[#9b2c2c] dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                          {deletingStudentId === student.student_id ? 'Deleting...' : 'Delete'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </motion.section>
      </motion.div>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-[#e2e2de] p-0 sm:max-w-2xl dark:border-[#2c3138]">
        <DialogHeader className="border-b border-[#e2e2de] bg-[#fafaf8] p-5 dark:border-[#2c3138] dark:bg-[#181b1f]">
          <div className="flex items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f2f5f8] text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="font-serif text-xl font-semibold text-[#1a1c1b] dark:text-white">
                Add a student
              </DialogTitle>
              <DialogDescription className="mt-1">
                Enter student details, choose a class, and upload one to five face photos.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                Full name *
              </label>
              <Input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={cn(inputClass, 'pl-3')}
                placeholder="Ex: Jean Dupont"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                Email address *
              </label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={cn(inputClass, 'pl-3')}
                placeholder="Ex: jean.dupont@email.com"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                Initial password *
              </label>
              <Input
                type="password"
                autoComplete="new-password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className={cn(inputClass, 'pl-3')}
                placeholder="Set the student's sign-in password"
                required
              />
            </div>
            <StudentClassSelect
              id="add-student-class"
              value={selectedClassId}
              onChange={(value) => {
                setSelectedClassId(value);
                if (addError) setAddError(null);
              }}
              classes={classes}
              isLoading={isLoadingClasses}
              error={classOptionsError}
              onRetry={loadClassOptions}
              required={true}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
              Photos *
            </label>
            <FileUpload
              key={`add-${addPhotoResetKey}`}
              multiple={true}
              maxFiles={5}
              onChange={(files) => {
                setPhotos(files);
                if (addError) setAddError(null);
              }}
              label="Click or drag and drop 1–5 unique face photos"
            />
          </div>

          {addError && (
            <ModalErrorAlert message={addError} onClose={() => setAddError(null)} />
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-[#e2e2de] pt-4 dark:border-[#2c3138] sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowAddForm(false);
                setFormData({ name: '', email: '', password: '' });
                setSelectedClassId('');
                setPhotos([]);
                setAddError(null);
                setAddPhotoResetKey((value) => value + 1);
              }}
              className="h-10 rounded px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 rounded bg-[#1f3a5f] px-4 text-white hover:bg-[#152740]"
            >
              {isSubmitting ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Saving...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Save student
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog
      open={showEditForm}
      onOpenChange={(open) => {
        setShowEditForm(open);
        setEditError(null);
        if (!open) {
          setCurrentEditingStudent(null);
          setSelectedClassId('');
          setPhotos([]);
          setPhotoUploadResetKey((value) => value + 1);
        }
      }}
    >
      {currentEditingStudent && (
        <DialogContent className="max-h-[90vh] overflow-y-auto border-[#e2e2de] p-0 sm:max-w-2xl dark:border-[#2c3138]">
          <DialogHeader className="border-b border-[#e2e2de] bg-[#fafaf8] p-5 dark:border-[#2c3138] dark:bg-[#181b1f]">
            <div className="flex items-center gap-3 pr-8">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f2f5f8] text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
                <Camera className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="font-serif text-xl font-semibold text-[#1a1c1b] dark:text-white">
                  Edit a student
                </DialogTitle>
                <DialogDescription className="mt-1">
                  Update student details and add up to five unique face profiles.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-6 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                  Full name *
                </label>
                <Input
                  type="text"
                  value={currentEditingStudent.name}
                  onChange={(e) =>
                    setCurrentEditingStudent((student) =>
                      student ? { ...student, name: e.target.value } : student
                    )
                  }
                  className={cn(inputClass, 'pl-3')}
                  placeholder="Ex: Jean Dupont"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                  Email address *
                </label>
                <Input
                  type="email"
                  value={currentEditingStudent.email}
                  onChange={(e) =>
                    setCurrentEditingStudent((student) =>
                      student ? { ...student, email: e.target.value } : student
                    )
                  }
                  className={cn(inputClass, 'pl-3')}
                  placeholder="Ex: jean.dupont@email.com"
                  required
                />
              </div>

              <StudentClassSelect
                id="edit-student-class"
                value={selectedClassId}
                onChange={(value) => {
                  setSelectedClassId(value);
                  if (editError) setEditError(null);
                }}
                classes={classes}
                isLoading={isLoadingClasses}
                error={classOptionsError}
                onRetry={loadClassOptions}
                required={false}
                className={inputClass}
              />
            </div>

            <div>
              <div className="mb-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300">
                  Face photos
                </label>
                <p className="mt-1 text-xs text-[#7e848a] dark:text-slate-400">
                  {currentEditingStudent.photos_count ?? 0} of 5 saved; {remainingPhotoSlots} more can be added.
                  Up to 5 photos can be selected per update. Exact duplicate image files are skipped; similar-looking photos are allowed. Uploaded images are not stored.
                </p>
              </div>
              <FileUpload
                key={`${currentEditingStudent.student_id}-${photoUploadResetKey}`}
                multiple={true}
                maxFiles={5}
                onChange={(files) => {
                  setPhotos(files);
                  if (editError) setEditError(null);
                }}
                label="Select up to 5 face photos; exact duplicate files are skipped"
              />
            </div>

            <div className="flex flex-col gap-2 rounded border border-[#9b2c2c]/30 bg-[#faf2f2] p-4 dark:border-rose-900 dark:bg-rose-950/20 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-[#1a1c1b] dark:text-white">
                  Remove all face profiles
                </p>
                <p className="mt-1 text-xs text-[#5a6065] dark:text-slate-400">
                  Clears this student&apos;s saved face embeddings and duplicate-image hashes. The student record stays.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={
                  isSubmitting ||
                  clearingProfilesStudentId !== null ||
                  (currentEditingStudent.photos_count ?? 0) === 0
                }
                onClick={() => setStudentToClearProfiles(currentEditingStudent)}
                className="shrink-0 rounded border-[#9b2c2c]/40 text-[#9b2c2c] hover:bg-[#f4e4e4] hover:text-[#7f1d1d] dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Clear all profiles
              </Button>
            </div>

            {editError && (
              <ModalErrorAlert message={editError} onClose={() => setEditError(null)} />
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-[#e2e2de] pt-4 dark:border-[#2c3138] sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowEditForm(false);
                  setCurrentEditingStudent(null);
                  setSelectedClassId('');
                  setPhotos([]);
                  setEditError(null);
                  setPhotoUploadResetKey((value) => value + 1);
                }}
                className="h-10 rounded px-4"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-10 rounded bg-[#1f3a5f] px-4 text-white hover:bg-[#152740]"
              >
                {isSubmitting ? (
                  <>
                    <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Editing...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Edit student
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
    <AlertDialog
      open={studentToClearProfiles !== null}
      onOpenChange={(open) => {
        if (!open && clearingProfilesStudentId === null) {
          setStudentToClearProfiles(null);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear all face profiles?</AlertDialogTitle>
          <AlertDialogDescription>
            {studentToClearProfiles
              ? `This removes all saved face profiles for ${studentToClearProfiles.name}. The student record will remain, but face recognition will not work until new photos are added.`
              : 'This removes all saved face profiles for this student.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            variant="outline"
            size="default"
            disabled={clearingProfilesStudentId !== null}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (studentToClearProfiles) {
                void handleClearFaceProfiles(studentToClearProfiles);
              }
            }}
            disabled={clearingProfilesStudentId !== null}
            className="bg-[#9b2c2c] text-white hover:bg-[#7f1d1d]"
          >
            {clearingProfilesStudentId !== null ? 'Clearing...' : 'Clear profiles'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog
      open={studentToDelete !== null}
      onOpenChange={(open) => {
        if (!open && deletingStudentId === null) {
          setStudentToDelete(null);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this student?</AlertDialogTitle>
          <AlertDialogDescription>
            {studentToDelete
              ? `This will permanently delete ${studentToDelete.name} and their associated records. This action cannot be undone.`
              : 'This action cannot be undone.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            variant="outline"
            size="default"
            disabled={deletingStudentId !== null}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (studentToDelete) {
                void handleDeleteStudent(studentToDelete);
              }
            }}
            disabled={deletingStudentId !== null}
            className="bg-[#9b2c2c] text-white hover:bg-[#7f1d1d]"
          >
            {deletingStudentId !== null ? 'Deleting...' : 'Delete student'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    {/* ═══ DIALOGUE HISTORIQUE D'ASSIDUITÉ D'UN ÉTUDIANT ═══ */}
    <Dialog
      open={historyStudent !== null}
      onOpenChange={(open) => {
        if (!open) {
          setHistoryStudent(null);
          setHistoryRecords([]);
        }
      }}
    >
      <DialogContent
        style={{ maxWidth: '880px', width: '94vw' }}
        className="!max-w-[880px] !w-[94vw] max-h-[88vh] overflow-y-auto overflow-x-hidden p-6 rounded-md border-[#e2e2de] dark:border-[#2c3138]"
      >
        <DialogHeader className="border-b border-[#e2e2de] pb-4 dark:border-[#2c3138]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f2f7f4] text-[#2f6b4f] dark:bg-emerald-950/70 dark:text-emerald-300 border border-[#2f6b4f]/25 dark:border-emerald-800/40">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="font-serif text-xl font-bold text-[#1a1c1b] dark:text-white">
                Historique de présence - {historyStudent?.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#5a6065] dark:text-slate-400 mt-0.5">
                {historyStudent?.email} {historyStudent?.class ? `• Classe: ${historyStudent.class}` : ''}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {historyLoading ? (
          <div className="flex min-h-60 flex-col items-center justify-center gap-3 p-8">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1f3a5f] border-t-transparent" />
            <p className="text-xs text-[#5a6065]">Chargement de l&apos;historique...</p>
          </div>
        ) : (
          <div className="space-y-6 pt-3">
            {/* Cartes stats bien aérées */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded border border-[#e2e2de] dark:border-[#2c3138] p-4 bg-[#fafaf8] dark:bg-[#14171a]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">Assiduité</span>
                  <TrendingUp className="h-4 w-4 text-[#2f6b4f]" />
                </div>
                <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#2f6b4f] dark:text-emerald-400 tabular-nums">
                  {historyStats.rate}%
                </p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-[#e2e2de] dark:bg-[#232830] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${historyStats.rate >= 80 ? 'bg-[#2f6b4f]' : historyStats.rate >= 70 ? 'bg-[#8a6d1d]' : 'bg-[#9b2c2c]'}`}
                    style={{ width: `${Math.min(100, Math.max(0, historyStats.rate))}%` }}
                  />
                </div>
              </div>

              <div className="rounded border border-[#e2e2de] dark:border-[#2c3138] p-4 bg-[#fafaf8] dark:bg-[#14171a]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">Absences</span>
                  <XCircle className="h-4 w-4 text-[#9b2c2c]" />
                </div>
                <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#9b2c2c] dark:text-rose-400 tabular-nums">
                  {historyStats.absent}
                </p>
                <span className="text-xs text-[#7e848a]">séance(s) manquée(s)</span>
              </div>

              <div className="rounded border border-[#e2e2de] dark:border-[#2c3138] p-4 bg-[#fafaf8] dark:bg-[#14171a]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">Présences</span>
                  <CheckCircle2 className="h-4 w-4 text-[#2f6b4f]" />
                </div>
                <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#1a1c1b] dark:text-white tabular-nums">
                  {historyStats.present}
                </p>
                <span className="text-xs text-[#7e848a]">séance(s) validée(s)</span>
              </div>

              <div className="rounded border border-[#e2e2de] dark:border-[#2c3138] p-4 bg-[#fafaf8] dark:bg-[#14171a]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">Total séances</span>
                  <Calendar className="h-4 w-4 text-[#1f3a5f] dark:text-blue-400" />
                </div>
                <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#1a1c1b] dark:text-white tabular-nums">
                  {historyStats.total}
                </p>
                <span className="text-xs text-[#7e848a]">séance(s) enregistrée(s)</span>
              </div>
            </div>

            {/* Filtres matière / date / statut bien alignés */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <div className="flex-1 min-w-[170px]">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-400 mb-1">Matière</label>
                <select
                  value={historyCourseFilter}
                  onChange={(e) => setHistoryCourseFilter(e.target.value)}
                  className="w-full h-10 px-3 rounded border border-[#e2e2de] dark:border-[#2c3138] bg-white dark:bg-[#14171a] text-xs font-medium text-[#1a1c1b] dark:text-slate-200 focus:outline-none focus:border-[#1f3a5f]"
                >
                  <option value="all">Toutes les matières</option>
                  {Array.from(new Set(historyRecords.map((r) => r.course_name).filter(Boolean))).map((c: any) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="w-full sm:w-48">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-400 mb-1">Date</label>
                <input
                  type="date"
                  value={historyDateFilter}
                  onChange={(e) => setHistoryDateFilter(e.target.value)}
                  className="w-full h-10 px-3 rounded border border-[#e2e2de] dark:border-[#2c3138] bg-white dark:bg-[#14171a] text-xs font-medium text-[#1a1c1b] dark:text-slate-200 focus:outline-none focus:border-[#1f3a5f]"
                />
              </div>

              <div className="w-full sm:w-48">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-400 mb-1">Statut</label>
                <select
                  value={historyStatusFilter}
                  onChange={(e) => setHistoryStatusFilter(e.target.value as any)}
                  className="w-full h-10 px-3 rounded border border-[#e2e2de] dark:border-[#2c3138] bg-white dark:bg-[#14171a] text-xs font-medium text-[#1a1c1b] dark:text-slate-200 focus:outline-none focus:border-[#1f3a5f]"
                >
                  <option value="all">Tous les statuts</option>
                  <option value="present">Présents uniquement</option>
                  <option value="absent">Absents uniquement</option>
                </select>
              </div>

              {(historyCourseFilter !== 'all' || historyDateFilter !== '' || historyStatusFilter !== 'all') && (
                <div className="self-end sm:self-auto sm:pt-5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setHistoryCourseFilter('all');
                      setHistoryDateFilter('');
                      setHistoryStatusFilter('all');
                    }}
                    className="h-10 px-3 text-xs text-[#1f3a5f] hover:text-[#152740]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                    Effacer
                  </Button>
                </div>
              )}
            </div>

            {/* Tableau */}
            <div className="overflow-hidden rounded border border-[#e2e2de] dark:border-[#2c3138]">
              {historyRecords.filter((r) => {
                if (historyCourseFilter !== 'all' && r.course_name !== historyCourseFilter) return false;
                if (historyDateFilter && !r.session_date.startsWith(historyDateFilter)) return false;
                if (historyStatusFilter !== 'all' && r.status !== historyStatusFilter) return false;
                return true;
              }).length === 0 ? (
                <div className="p-10 text-center text-xs text-[#5a6065]">
                  Aucune séance enregistrée pour cet étudiant.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#fafaf8] dark:bg-[#181b1f]">
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em] py-3.5">Date</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em] py-3.5">Matière</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em] py-3.5">Statut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historyRecords
                      .filter((r) => {
                        if (historyCourseFilter !== 'all' && r.course_name !== historyCourseFilter) return false;
                        if (historyDateFilter && !r.session_date.startsWith(historyDateFilter)) return false;
                        if (historyStatusFilter !== 'all' && r.status !== historyStatusFilter) return false;
                        return true;
                      })
                      .map((rec) => {
                        const isP = rec.status === 'present';
                        return (
                          <TableRow key={rec.attendance_id} className="hover:bg-[#fafaf8] dark:hover:bg-[#232830]/30">
                            <TableCell className="text-xs font-medium py-3.5 tabular-nums">
                              {new Date(rec.session_date).toLocaleDateString('fr-FR', {
                                weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
                              })}
                            </TableCell>
                            <TableCell className="text-xs py-3.5">
                              <div className="flex items-center gap-1.5 font-medium">
                                <BookOpen className="w-3.5 h-3.5 text-[#1f3a5f] dark:text-blue-400" />
                                <span>{rec.course_name || 'Standard'}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-3.5">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold border ${
                                isP
                                  ? 'bg-[#f2f7f4] text-[#2f6b4f] border-[#2f6b4f]/30 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                  : 'bg-[#faf2f2] text-[#9b2c2c] border-[#9b2c2c]/30 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                              }`}>
                                {isP ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                                {isP ? 'Présent' : 'Absent'}
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
}
