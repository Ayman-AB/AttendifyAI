'use client';

import { Camera, Upload } from 'lucide-react';

export type CaptureMode = 'webcam' | 'upload';

interface CaptureModeSwitcherProps {
  mode: CaptureMode;
  onModeChange: (mode: CaptureMode) => void;
}

export default function CaptureModeSwitcher({ mode, onModeChange }: CaptureModeSwitcherProps) {
  return (
    <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-4">
      <button
        type="button"
        onClick={() => onModeChange('webcam')}
        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
          mode === 'webcam'
            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
        }`}
      >
        <Camera className="w-4 h-4" />
        Webcam en direct
      </button>

      <button
        type="button"
        onClick={() => onModeChange('upload')}
        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
          mode === 'upload'
            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
        }`}
      >
        <Upload className="w-4 h-4" />
        Importer un fichier
      </button>
    </div>
  );
}
