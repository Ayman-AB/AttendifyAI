'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, Plus, Trash2, X, Check, Search, 
  Mail, Building, BookOpen, ToggleLeft, ToggleRight, Pencil
} from 'lucide-react';
import { api, ClassRecord, Professor } from '../services/api';
import Notification from '../components/Notification';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

const DEPARTMENT_OPTIONS = [
  'School of Computer Science',
  'School of Engineering',
  'School of Business',
  'School of Science',
];

export default function ProfessorsList() {
  const [professors, setProfessors] = useState<Professor[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [formOptionsError, setFormOptionsError] = useState('');
  const [isLoadingFormOptions, setIsLoadingFormOptions] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProfessor, setEditingProfessor] = useState<Professor | null>(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    email: '',
    department: '',
    subject: '',
    class_ids: [] as number[],
  });
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    department: '',
    subject: '',
    class_ids: [] as number[],
  });

  useEffect(() => {
    loadProfessors();
    loadFormOptions();
  }, []);

  const loadFormOptions = async () => {
    setFormOptionsError('');
    setIsLoadingFormOptions(true);
    try {
      const classResponse = await api.getClasses();
      if (!classResponse.success) {
        throw new Error('Failed to load class options');
      }
      setClasses(classResponse.classes);
    } catch (error) {
      console.error('Error loading professor form options:', error);
      setFormOptionsError(error instanceof Error ? error.message : 'Failed to load class options');
    } finally {
      setIsLoadingFormOptions(false);
    }
  };

  const loadProfessors = async () => {
    try {
      const response = await api.getAllProfessors();
      if (response.success) {
        setProfessors(response.professors);
      }
    } catch (error) {
      console.error('Error loading professors:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const response = await api.registerProfessor({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        department: formData.department || undefined,
        subject: formData.subject.trim() || undefined,
        class_ids: formData.class_ids,
      });

      if (response.success) {
        await loadFormOptions();
        loadProfessors();
        setShowAddModal(false);
        resetForm();
      } else {
        setError(response.message || 'Failed to add professor');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to add professor');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this professor?')) return;

    try {
      const response = await api.deleteProfessor(id);
      if (response.success) {
        loadProfessors();
      }
    } catch (error) {
      console.error('Error deleting professor:', error);
    }
  };

  const handleToggleActive = async (professor: Professor) => {
    try {
      await api.updateProfessor(professor.professor_id, {
        is_active: !professor.is_active,
      });
      loadProfessors();
    } catch (error) {
      console.error('Error updating professor:', error);
    }
  };

  const openEditModal = (professor: Professor) => {
    setEditingProfessor(professor);
    setEditFormData({
      name: professor.professor_name,
      email: professor.email,
      department: professor.department || '',
      subject: professor.subject || '',
      class_ids: classes
        .filter((classRecord) => classRecord.professor_ids.includes(professor.professor_id))
        .map((classRecord) => classRecord.id),
    });
    setEditError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfessor) return;

    setIsSavingEdit(true);
    setEditError('');

    try {
      const response = await api.updateProfessor(editingProfessor.professor_id, {
        name: editFormData.name.trim(),
        email: editFormData.email.trim(),
        department: editFormData.department,
        subject: editFormData.subject.trim(),
        class_ids: editFormData.class_ids,
      });
      if (!response.success) {
        throw new Error(response.message || 'Failed to update professor');
      }

      await loadProfessors();
      await loadFormOptions();
      setEditingProfessor(null);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Failed to update professor');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', email: '', password: '', department: '', subject: '', class_ids: [] });
    setError('');
  };

  const filteredProfessors = professors.filter(p =>
    p.professor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.department?.toLowerCase().includes(searchTerm.toLowerCase())
  );
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#e2e2de] pb-5 dark:border-[#2c3138]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
            Faculty Directory
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
            Professors
          </h1>
          <p className="text-sm text-[#5a6065] dark:text-slate-400 mt-1">
            Manage professor accounts
          </p>
        </div>
        <button
          onClick={() => {
            setShowAddModal(true);
          }}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Professor
        </button>
      </motion.div>

      {/* Search */}
      <motion.div variants={itemVariants} className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search professors..."
          className="input-field pl-9"
        />
      </motion.div>

      {/* Professors List */}
      <motion.div variants={itemVariants} className="card overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 border-2 border-[#1f3a5f] border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : filteredProfessors.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="w-10 h-10 text-[#7e848a] mx-auto mb-3" />
            <p className="font-serif text-base font-semibold text-[#1a1c1b] dark:text-white">No professors found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#fafaf8] dark:bg-[#181b1f] border-b border-[#e2e2de] dark:border-[#2c3138]">
                <tr>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold tracking-[0.06em] text-[#5a6065] dark:text-slate-400 uppercase">Name</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold tracking-[0.06em] text-[#5a6065] dark:text-slate-400 uppercase">Email</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold tracking-[0.06em] text-[#5a6065] dark:text-slate-400 uppercase hidden md:table-cell">Department</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold tracking-[0.06em] text-[#5a6065] dark:text-slate-400 uppercase hidden md:table-cell">Subject</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold tracking-[0.06em] text-[#5a6065] dark:text-slate-400 uppercase">Status</th>
                  <th className="px-4 py-3 text-right text-[11px] font-semibold tracking-[0.06em] text-[#5a6065] dark:text-slate-400 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e2de] dark:divide-[#2c3138]">
                {filteredProfessors.map((professor) => (
                  <tr key={professor.professor_id} className="hover:bg-[#fafaf8] dark:hover:bg-[#232830]/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#1a1c1b] dark:text-white">{professor.professor_name}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#5a6065] dark:text-slate-300">{professor.email}</td>
                    <td className="px-4 py-3 text-sm text-[#5a6065] dark:text-slate-300 hidden md:table-cell">
                      {professor.department || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#5a6065] dark:text-slate-300 hidden md:table-cell">{professor.subject || '-'}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggleActive(professor)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-xs font-medium ${
                          professor.is_active
                            ? 'border-[#2f6b4f]/30 bg-[#f2f7f4] text-[#2f6b4f] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'border-[#e2e2de] bg-[#fafaf8] text-[#5a6065] dark:border-[#2c3138] dark:bg-[#14171a] dark:text-slate-400'
                        }`}
                      >
                        {professor.is_active ? (
                          <>
                            <ToggleRight className="w-3.5 h-3.5" />
                            Active
                          </>
                        ) : (
                          <>
                            <ToggleLeft className="w-3.5 h-3.5" />
                            Inactive
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openEditModal(professor)}
                        disabled={isLoadingFormOptions}
                        aria-label={`Edit ${professor.professor_name}`}
                        className="p-1.5 rounded text-[#5a6065] hover:text-[#1f3a5f] hover:bg-[#efefec] dark:text-slate-400 dark:hover:text-blue-300 dark:hover:bg-[#232830] transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(professor.professor_id)}
                        aria-label={`Delete ${professor.professor_name}`}
                        className="p-1.5 rounded text-[#5a6065] hover:text-[#9b2c2c] hover:bg-[#faf2f2] dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Add Professor Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#1a1a1a]/30 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
            onClick={() => { setShowAddModal(false); resetForm(); }}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="card p-6 w-full max-w-xl max-h-[85vh] overflow-y-auto shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#e2e2de] pb-4 mb-5 dark:border-[#2c3138]">
                <h2 className="font-serif text-xl font-semibold text-[#1a1c1b] dark:text-white">
                  Add Professor
                </h2>
                <button
                  onClick={() => { setShowAddModal(false); resetForm(); }}
                  className="p-1 rounded text-[#7e848a] hover:text-[#1a1c1b] dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {error && (
                <Notification type="error" message={error} />
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="input-field"
                    placeholder="John Doe"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Email *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="input-field pl-9"
                      placeholder="professor@email.com"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Password *
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="input-field"
                    placeholder="Create password"
                    required
                    minLength={6}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Department *
                  </label>
                  <div className="relative">
                    <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
                    <select
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="input-field pl-9"
                      required
                      disabled={isLoadingFormOptions || !!formOptionsError}
                    >
                      <option value="" disabled>Select a department</option>
                      {DEPARTMENT_OPTIONS.map((department) => (
                        <option key={department} value={department}>
                          {department}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Class
                  </label>
                  {formOptionsError ? (
                    <Notification type="error" message={formOptionsError} />
                  ) : isLoadingFormOptions ? (
                    <p className="text-sm text-[#5a6065] dark:text-slate-400">Loading classes...</p>
                  ) : classes.length === 0 ? (
                    <p className="text-sm text-[#5a6065] dark:text-slate-400">No classes available.</p>
                  ) : (
                    <select
                      value={String(formData.class_ids[0] ?? '')}
                      onChange={(e) => setFormData({
                        ...formData,
                        class_ids: e.target.value ? [Number(e.target.value)] : [],
                      })}
                      className="input-field"
                      disabled={isLoadingFormOptions || !!formOptionsError}
                    >
                      <option value="">Select a class</option>
                      {classes.map((classRecord) => (
                        <option key={classRecord.id} value={classRecord.id}>
                          {classRecord.filiere_code} - {classRecord.code} ({classRecord.name})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Subject
                  </label>
                  <div className="relative">
                    <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
                    <input
                      type="text"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="input-field pl-9"
                      placeholder="e.g., Mathematics"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => { setShowAddModal(false); resetForm(); }}
                    className="btn-secondary flex-1"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={isLoadingFormOptions || !!formOptionsError} className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-50">
                    <Check className="w-4 h-4" />
                    Add Professor
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingProfessor && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#1a1a1a]/30 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
            onClick={() => {
              if (!isSavingEdit) setEditingProfessor(null);
            }}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="card p-6 w-full max-w-xl max-h-[85vh] overflow-y-auto shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#e2e2de] pb-4 mb-5 dark:border-[#2c3138]">
                <h2 className="font-serif text-xl font-semibold text-[#1a1c1b] dark:text-white">
                  Edit Professor
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingProfessor(null)}
                  disabled={isSavingEdit}
                  aria-label="Close edit professor form"
                  className="p-1 rounded text-[#7e848a] hover:text-[#1a1c1b] dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {editError && (
                <Notification type="error" message={editError} />
              )}

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={editFormData.name}
                    onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Email *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
                    <input
                      type="email"
                      value={editFormData.email}
                      onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                      className="input-field pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Department
                  </label>
                  <div className="relative">
                    <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
                    <select
                      value={editFormData.department}
                      onChange={(e) => setEditFormData({ ...editFormData, department: e.target.value })}
                      className="input-field pl-9"
                      required
                      disabled={isLoadingFormOptions || !!formOptionsError}
                    >
                      <option value="" disabled>Select a department</option>
                      {DEPARTMENT_OPTIONS.map((department) => (
                        <option key={department} value={department}>
                          {department}
                        </option>
                      ))}
                      {editFormData.department && !DEPARTMENT_OPTIONS.includes(editFormData.department) && (
                        <option value={editFormData.department}>{editFormData.department} (existing)</option>
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Class
                  </label>
                  {formOptionsError ? (
                    <Notification type="error" message={formOptionsError} />
                  ) : isLoadingFormOptions ? (
                    <p className="text-sm text-[#5a6065] dark:text-slate-400">Loading classes...</p>
                  ) : classes.length === 0 ? (
                    <p className="text-sm text-[#5a6065] dark:text-slate-400">No classes available.</p>
                  ) : (
                    <select
                      value={String(editFormData.class_ids[0] ?? '')}
                      onChange={(e) => setEditFormData({
                        ...editFormData,
                        class_ids: e.target.value ? [Number(e.target.value)] : [],
                      })}
                      className="input-field"
                      disabled={isLoadingFormOptions || !!formOptionsError}
                    >
                      <option value="">Select a class</option>
                      {classes.map((classRecord) => (
                        <option key={classRecord.id} value={classRecord.id}>
                          {classRecord.filiere_code} - {classRecord.code} ({classRecord.name})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    Subject
                  </label>
                  <div className="relative">
                    <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
                    <input
                      type="text"
                      value={editFormData.subject}
                      onChange={(e) => setEditFormData({ ...editFormData, subject: e.target.value })}
                      className="input-field pl-9"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfessor(null)}
                    disabled={isSavingEdit}
                    className="btn-secondary flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit || isLoadingFormOptions || !!formOptionsError}
                    className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSavingEdit ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Save Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
