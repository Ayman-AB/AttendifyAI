'use client';

import { useState } from 'react';
import { Upload, X, Image as ImageIcon, AlertCircle } from 'lucide-react';

interface FileUploadProps {
  multiple?: boolean;
  maxFiles?: number;
  onChange: (files: File[]) => void;
  accept?: string;
  label?: string;
}

const getFileSignature = (file: File) => `${file.name}:${file.size}:${file.lastModified}`;

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string) || '');
    reader.readAsDataURL(file);
  });

export default function FileUpload({
  multiple = false,
  maxFiles = 5,
  onChange,
  accept = 'image/*',
  label = 'Telecharger des photos',
}: FileUploadProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (selectedFiles.length === 0) return;

    const existingSignatures = new Set(files.map(getFileSignature));
    const uniqueNewFiles: File[] = [];
    const duplicateNames: string[] = [];

    for (const file of selectedFiles) {
      const signature = getFileSignature(file);
      if (existingSignatures.has(signature)) {
        duplicateNames.push(file.name);
        continue;
      }
      existingSignatures.add(signature);
      uniqueNewFiles.push(file);
    }

    const availableSlots = multiple ? Math.max(0, maxFiles - files.length) : 1;
    const filesToAdd = multiple
      ? uniqueNewFiles.slice(0, availableSlots)
      : uniqueNewFiles.slice(0, 1);

    const warnings: string[] = [];
    if (duplicateNames.length > 0) {
      warnings.push(
        `Duplicate photo ignored (${duplicateNames.join(', ')}): each photo must be distinct.`
      );
    }
    if (multiple && uniqueNewFiles.length > availableSlots) {
      warnings.push(`Maximum ${maxFiles} photos allowed; extra files were skipped.`);
    }
    setSelectionError(warnings.length > 0 ? warnings.join(' ') : null);

    if (filesToAdd.length === 0) return;

    const newFiles = multiple ? [...files, ...filesToAdd] : filesToAdd;
    const newDataUrls = await Promise.all(filesToAdd.map(readFileAsDataUrl));
    setFiles(newFiles);
    setPreviews(multiple ? [...previews, ...newDataUrls] : newDataUrls);
    onChange(newFiles);
  };

  const removeFile = (index: number) => {
    const newFiles = files.filter((_, i) => i !== index);
    const newPreviews = previews.filter((_, i) => i !== index);
    setFiles(newFiles);
    setPreviews(newPreviews);
    setSelectionError(null);
    onChange(newFiles);
  };

  return (
    <div className="space-y-3">
      <label className="block">
        <div className="border border-dashed border-[#c8c8c2] dark:border-[#2c3138] rounded-md p-5 text-center hover:border-[#1f3a5f] dark:hover:border-blue-400 transition-colors cursor-pointer bg-[#fafaf8] dark:bg-[#14171a]">
          <input
            type="file"
            multiple={multiple}
            accept={accept}
            onChange={handleFileChange}
            className="hidden"
            disabled={multiple ? files.length >= maxFiles : files.length >= 1}
          />
          <Upload className="h-7 w-7 text-[#7e848a] mx-auto mb-2" />
          <p className="text-sm font-medium text-[#1a1c1b] dark:text-slate-200">{label}</p>
          <p className="text-xs text-[#7e848a] dark:text-slate-400 mt-1">
            {multiple ? `Maximum ${maxFiles} fichiers` : 'Un seul fichier'}
          </p>
        </div>
      </label>

      {selectionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-[#8a6d1d]/30 bg-[#faf6ed] px-3 py-2 text-xs font-medium text-[#8a6d1d] dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#8a6d1d] dark:text-amber-400" />
          <span className="flex-1">{selectionError}</span>
          <button
            type="button"
            onClick={() => setSelectionError(null)}
            className="rounded p-0.5 hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
            aria-label="Dismiss upload warning"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {previews.length > 0 && (
        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {previews.map((preview, index) => (
            <div key={index} className="relative group">
              <div className="aspect-square rounded overflow-hidden bg-[#fafaf8] dark:bg-[#14171a] border border-[#e2e2de] dark:border-[#2c3138]">
                <img
                  src={preview}
                  alt={`Preview ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() => removeFile(index)}
                className="absolute -top-1.5 -right-1.5 bg-[#9b2c2c] text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                aria-label={`Remove photo ${index + 1}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <div className="absolute bottom-1.5 left-1.5 bg-[#1a1c1b]/80 text-white text-xs px-1.5 py-0.5 rounded flex items-center tabular-nums">
                <ImageIcon className="h-3 w-3 mr-1" />
                {index + 1}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
