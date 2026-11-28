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
      className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
      <div className="flex-1">{message}</div>
      <button
        type="button"
        onClick={onClose}
        className="rounded p-0.5 text-red-600 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-900/50"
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
        className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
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
        <div role="alert" className="mt-1.5 flex items-center justify-between gap-2 text-sm text-red-600 dark:text-red-400">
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
        <p className="mt-1.5 text-sm text-amber-700 dark:text-amber-300">
          No classes found yet. Create a class first on the{' '}
          <Link href="/admin/classes" className="font-medium underline hover:no-underline">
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
    'h-10 rounded-lg border-slate-200 bg-white pl-9 shadow-none focus-visible:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900';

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
        <div className="flex flex-col gap-5 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Students
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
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
            className="h-10 shrink-0 rounded-lg bg-brand-600 px-4 text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add student
          </Button>
        </div>
      </motion.section>
      {notification && (
        <motion.div variants={itemVariants}>
          <Notification
            type={notification.type}
            message={notification.message}
            onClose={() => setNotification(null)}
          />
        </motion.div>
      )}

      <motion.section variants={itemVariants} className="grid gap-3 sm:grid-cols-2">
        <Card className="border-slate-200 shadow-none dark:border-slate-800">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered students</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-slate-950 dark:text-white">
                {allStudents.length}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-none dark:border-slate-800">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Classes</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-slate-950 dark:text-white">
                {uniqueClasses.length}
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.section>

      <motion.section variants={itemVariants}>
        <Card className="overflow-hidden border-slate-200 shadow-none dark:border-slate-800">
          <CardHeader className="grid grid-cols-1 gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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
              <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  loadStudentsByClass(e.target.value);
                }}
                aria-label="Filter by class"
                className={cn(inputClass, 'w-full appearance-none pr-8')}
              >
                <option value="">All classes</option>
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
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
              <p className="text-sm text-slate-500 dark:text-slate-400">Loading students...</p>
            </CardContent>
          ) : filteredStudents.length === 0 ? (
            <CardContent className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
                <User className="h-5 w-5 text-slate-500" />
              </div>
              <p className="font-medium text-slate-900 dark:text-white">No students found</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try another search or class filter.
              </p>
            </CardContent>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-slate-100 bg-slate-50/70 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:bg-slate-900/60">
                  {['ID', 'Name', 'Email', 'Class', 'Date', 'Actions'].map((heading) => (
                    <TableHead
                      key={heading}
                      className="px-5 text-xs font-medium text-slate-500 dark:text-slate-400"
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
                    className="border-slate-100 transition-colors hover:bg-slate-50/70 dark:border-slate-800 dark:hover:bg-slate-900/50"
                  >
                    <TableCell className="px-5 py-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {student.student_id}
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <div className="flex min-w-40 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                          {student.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-slate-900 dark:text-white">{student.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-2">
                        <Mail className="h-4 w-4 text-slate-400" />
                        {student.email}
                      </span>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <Badge variant="outline" className="rounded-md border-slate-200 bg-slate-50 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {student.class || 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-slate-400" />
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
                          className="h-8 rounded-md px-2.5 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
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
                          className="h-8 rounded-md px-2.5 text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-brand-950 dark:hover:text-brand-300"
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
                          className="h-8 rounded-md px-2.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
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
      <DialogContent className="max-h-[90vh] overflow-y-auto border-slate-200 p-0 sm:max-w-2xl dark:border-slate-800">
        <DialogHeader className="border-b border-slate-100 p-5 dark:border-slate-800">
          <div className="flex items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold text-slate-950 dark:text-white">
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
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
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
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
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
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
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
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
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

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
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
              className="h-10 rounded-lg px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 rounded-lg bg-brand-600 px-4 text-white hover:bg-brand-700"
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
        <DialogContent className="max-h-[90vh] overflow-y-auto border-slate-200 p-0 sm:max-w-2xl dark:border-slate-800" >
          <DialogHeader className="border-b border-slate-100 p-5 dark:border-slate-800">
          <div className="flex items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold text-slate-950 dark:text-white">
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
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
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
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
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
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Face photos
              </label>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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

          <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50/60 p-4 dark:border-red-900 dark:bg-red-950/20 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Remove all face profiles
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Clears this student's saved face embeddings and duplicate-image hashes. The student record stays.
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
              className="shrink-0 rounded-lg border-red-300 text-red-700 hover:bg-red-100 hover:text-red-800 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Clear all profiles
            </Button>
          </div>

          {editError && (
            <ModalErrorAlert message={editError} onClose={() => setEditError(null)} />
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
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
              className="h-10 rounded-lg px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 rounded-lg bg-brand-600 px-4 text-white hover:bg-brand-700"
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
            className="bg-red-600 text-white hover:bg-red-700"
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
            className="bg-red-600 text-white hover:bg-red-700"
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
        className="!max-w-[880px] !w-[94vw] max-h-[88vh] overflow-y-auto overflow-x-hidden p-6 sm:rounded-2xl border-slate-200 dark:border-slate-800"
      >
        <DialogHeader className="border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">
                Historique de présence - {historyStudent?.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {historyStudent?.email} {historyStudent?.class ? `• Classe: ${historyStudent.class}` : ''}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {historyLoading ? (
          <div className="flex min-h-60 flex-col items-center justify-center gap-3 p-8">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-emerald-600 border-t-transparent" />
            <p className="text-xs text-slate-500">Chargement de l'historique...</p>
          </div>
        ) : (
          <div className="space-y-6 pt-3">
            {/* Cartes stats bien aérées */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Assiduité</span>
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {historyStats.rate}%
                </p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${historyStats.rate >= 80 ? 'bg-emerald-500' : historyStats.rate >= 70 ? 'bg-amber-500' : 'bg-red-500'}`}
                    style={{ width: `${Math.min(100, Math.max(0, historyStats.rate))}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Absences</span>
                  <XCircle className="h-4 w-4 text-red-500" />
                </div>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-red-600 dark:text-red-400">
                  {historyStats.absent}
                </p>
                <span className="text-xs text-slate-400">séance(s) manquée(s)</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Présences</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {historyStats.present}
                </p>
                <span className="text-xs text-slate-400">séance(s) validée(s)</span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total séances</span>
                  <Calendar className="h-4 w-4 text-brand-500" />
                </div>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {historyStats.total}
                </p>
                <span className="text-xs text-slate-400">séance(s) enregistrée(s)</span>
              </div>
            </div>

            {/* Filtres matière / date / statut bien alignés */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <div className="flex-1 min-w-[170px]">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Matière</label>
                <select
                  value={historyCourseFilter}
                  onChange={(e) => setHistoryCourseFilter(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="all">Toutes les matières</option>
                  {Array.from(new Set(historyRecords.map((r) => r.course_name).filter(Boolean))).map((c: any) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="w-full sm:w-48">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Date</label>
                <input
                  type="date"
                  value={historyDateFilter}
                  onChange={(e) => setHistoryDateFilter(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <div className="w-full sm:w-48">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Statut</label>
                <select
                  value={historyStatusFilter}
                  onChange={(e) => setHistoryStatusFilter(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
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
                    className="h-10 px-3 text-xs text-brand-600 hover:text-brand-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                    Effacer
                  </Button>
                </div>
              )}
            </div>

            {/* Tableau */}
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              {historyRecords.filter((r) => {
                if (historyCourseFilter !== 'all' && r.course_name !== historyCourseFilter) return false;
                if (historyDateFilter && !r.session_date.startsWith(historyDateFilter)) return false;
                if (historyStatusFilter !== 'all' && r.status !== historyStatusFilter) return false;
                return true;
              }).length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Aucune séance enregistrée pour cet étudiant.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/75 dark:bg-slate-950/50">
                      <TableHead className="text-xs font-semibold uppercase py-3.5">Date</TableHead>
                      <TableHead className="text-xs font-semibold uppercase py-3.5">Matière</TableHead>
                      <TableHead className="text-xs font-semibold uppercase py-3.5">Statut</TableHead>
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
                          <TableRow key={rec.attendance_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                            <TableCell className="text-xs font-medium py-3.5">
                              {new Date(rec.session_date).toLocaleDateString('fr-FR', {
                                weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
                              })}
                            </TableCell>
                            <TableCell className="text-xs py-3.5">
                              <div className="flex items-center gap-1.5 font-medium">
                                <BookOpen className="w-3.5 h-3.5 text-brand-500" />
                                <span>{rec.course_name || 'Standard'}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-3.5">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                isP
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                  : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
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
