'use client';

import { Camera, ScanFace, Upload } from 'lucide-react';

export type CaptureMode = 'kiosk' | 'webcam' | 'upload';

interface CaptureModeSwitcherProps {
  mode: CaptureMode;
  onModeChange: (mode: CaptureMode) => void;
}

export default function CaptureModeSwitcher({ mode, onModeChange }: CaptureModeSwitcherProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-4">
      <button
        type="button"
        onClick={() => onModeChange('kiosk')}
        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all ${
          mode === 'kiosk'
            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
        }`}
      >
        <ScanFace className="w-4 h-4 shrink-0" />
        <span>Pointeuse (individuel)</span>
      </button>

      <button
        type="button"
        onClick={() => onModeChange('webcam')}
        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all ${
          mode === 'webcam'
            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
        }`}
      >
        <Camera className="w-4 h-4 shrink-0" />
        <span>Photo de groupe</span>
      </button>

      <button
        type="button"
        onClick={() => onModeChange('upload')}
        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all ${
          mode === 'upload'
            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
        }`}
      >
        <Upload className="w-4 h-4 shrink-0" />
        <span>Importer une photo</span>
      </button>
    </div>
  );
}
