'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { 
  UserPlus, ArrowLeft, Camera, 
  CheckCircle2, AlertCircle, Loader2, User, Mail, Lock
} from 'lucide-react';
import { api, ClassRecord } from '../services/api';
import FileUpload from '../components/FileUpload';
import Notification from '../components/Notification';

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

export default function RegisterStudent() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [photos, setPhotos] = useState<File[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [classOptionsError, setClassOptionsError] = useState('');
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    let isMounted = true;
    api.getClasses()
      .then((response) => {
        if (isMounted) {
          setClasses(response.classes);
        }
      })
      .catch((error) => {
        if (isMounted) {
          setClassOptionsError(error instanceof Error ? error.message : 'Failed to load classes');
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingClasses(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const showError = (message: string) => {
      setNotification({ type: 'error', message });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      showError('Veuillez remplir tous les champs obligatoires (nom, email et mot de passe).');
      return;
    }

    if (photos.length === 0) {
      showError('Aucune photo sélectionnée : veuillez télécharger 1 à 5 photos faciales distinctes.');
      return;
    }

    setIsLoading(true);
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
          message: `Étudiant enregistré avec succès! (${response.photos_analyzed} photo(s) analysée(s); ${response.duplicates_skipped ?? 0} doublon(s) ignoré(s))`,
        });
        setTimeout(() => {
          router.push('/admin/students');
        }, 2000);
      } else {
        showError(response.message || "Erreur lors de l'enregistrement de l'étudiant.");
      }
    } catch (error) {
      showError(error instanceof Error ? error.message : 'Erreur de connexion au serveur');
    } finally {
      setIsLoading(false);
    }
  };

  const inputFields = [
    {
      id: 'name',
      label: 'Nom Complet',
      type: 'text',
      icon: User,
      placeholder: 'Ex: Jean Dupont',
      required: true,
    },
    {
      id: 'email',
      label: 'Email',
      type: 'email',
      icon: Mail,
      placeholder: 'Ex: jean.dupont@email.com',
      required: true,
    },
    {
      id: 'password',
      label: 'Mot de passe initial',
      type: 'password',
      icon: Lock,
      placeholder: "Definissez le mot de passe de l'etudiant",
      required: true,
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="max-w-2xl mx-auto"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="mb-6 border-b border-[#e2e2de] pb-5 dark:border-[#2c3138]">
        <button
          onClick={() => router.back()}
          className="flex items-center text-[#5a6065] dark:text-slate-400 hover:text-[#1a1c1b] dark:hover:text-white mb-4 transition-colors group text-xs font-semibold uppercase tracking-[0.06em]"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1.5 group-hover:-translate-x-0.5 transition-transform" />
          Retour
        </button>

        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded bg-[#f2f5f8] text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
              Student Enrollment
            </p>
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
              Enregistrer un etudiant
            </h1>
            <p className="text-sm text-[#5a6065] dark:text-slate-400">
              Ajoutez un nouvel etudiant avec reconnaissance faciale
            </p>
          </div>
        </div>

        {/* Info text */}
        <p className="text-xs text-[#7e848a] dark:text-slate-400 ml-12">
          1 a 5 photos recommandees pour une meilleure precision
        </p>
      </motion.div>

      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Form */}
      <motion.form
        variants={itemVariants}
        onSubmit={handleSubmit}
        className="card p-6 space-y-6"
      >
        <div className="border-b border-[#e2e2de] pb-5 dark:border-[#2c3138]">
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7e848a] dark:text-slate-400">
            Section 1 · Identity Details
          </p>
          {/* Form Fields */}
          <div className="space-y-4">
            {inputFields.map((field, index) => {
              const Icon = field.icon;
              return (
                <motion.div
                  key={field.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
                    {field.label} {field.required && <span className="text-[#9b2c2c]">*</span>}
                  </label>
                  <div className="relative">
                    <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7e848a]" />
                    <input
                      type={field.type}
                      value={formData[field.id as keyof typeof formData]}
                      onChange={(e) => setFormData({ ...formData, [field.id]: e.target.value })}
                      className="input-field pl-9"
                      placeholder={field.placeholder}
                      required={field.required}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="border-b border-[#e2e2de] pb-5 dark:border-[#2c3138]"
        >
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7e848a] dark:text-slate-400">
            Section 2 · Cohort Assignment
          </p>
          <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
            Class (optional)
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="input-field w-full min-w-0 max-w-full"
            disabled={isLoadingClasses || !!classOptionsError}
          >
            <option value="">No class</option>
            {classes.map((classRecord) => (
              <option key={classRecord.id} value={classRecord.id}>
                {classRecord.filiere_code} - {classRecord.code} ({classRecord.name})
              </option>
            ))}
          </select>
          {classOptionsError && (
            <Notification type="error" message={classOptionsError} />
          )}
        </motion.div>

        {/* Photo Upload Section */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7e848a] dark:text-slate-400">
            Section 3 · Biometric Photos
          </p>
          <label className="block text-xs font-semibold uppercase tracking-[0.04em] text-[#5a6065] dark:text-slate-300 mb-1.5">
            <div className="flex items-center gap-1.5">
              <Camera className="w-4 h-4" />
              Photos de l'etudiant <span className="text-[#9b2c2c]">*</span>
            </div>
          </label>
          <FileUpload
            multiple
            maxFiles={5}
            onChange={setPhotos}
            label="Cliquez ou glissez pour telecharger 1 a 5 photos"
          />
          <p className="text-xs text-[#7e848a] dark:text-slate-400 mt-2 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            Utilisez des photos claires avec differents angles
          </p>
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex gap-3 border-t border-[#e2e2de] pt-4 dark:border-[#2c3138]"
        >
          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Enregistrement...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Enregistrer
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="btn-secondary"
          >
            Annuler
          </button>
        </motion.div>
      </motion.form>
    </motion.div>
  );
}
