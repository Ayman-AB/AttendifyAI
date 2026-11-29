'use client';

import { Camera, ScanFace, Upload } from 'lucide-react';

export type CaptureMode = 'kiosk' | 'webcam' | 'upload';

interface CaptureModeSwitcherProps {
  mode: CaptureMode;
  onModeChange: (mode: CaptureMode) => void;
}

export default function CaptureModeSwitcher({ mode, onModeChange }: CaptureModeSwitcherProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-[#fafaf8] dark:bg-[#181b1f] border border-[#e2e2de] dark:border-[#2c3138] rounded mb-4">
      <button
        type="button"
        onClick={() => onModeChange('kiosk')}
        className={`flex items-center justify-center gap-2 py-2 px-3 rounded text-xs sm:text-sm font-medium transition-colors ${
          mode === 'kiosk'
            ? 'bg-white dark:bg-[#232830] text-[#1f3a5f] dark:text-blue-300 border border-[#e2e2de] dark:border-[#2c3138] font-semibold'
            : 'text-[#5a6065] hover:text-[#1a1c1b] dark:hover:text-slate-200'
        }`}
      >
        <ScanFace className="w-4 h-4 shrink-0" />
        <span>Pointeuse (individuel)</span>
      </button>

      <button
        type="button"
        onClick={() => onModeChange('webcam')}
        className={`flex items-center justify-center gap-2 py-2 px-3 rounded text-xs sm:text-sm font-medium transition-colors ${
          mode === 'webcam'
            ? 'bg-white dark:bg-[#232830] text-[#1f3a5f] dark:text-blue-300 border border-[#e2e2de] dark:border-[#2c3138] font-semibold'
            : 'text-[#5a6065] hover:text-[#1a1c1b] dark:hover:text-slate-200'
        }`}
      >
        <Camera className="w-4 h-4 shrink-0" />
        <span>Photo de groupe</span>
      </button>

      <button
        type="button"
        onClick={() => onModeChange('upload')}
        className={`flex items-center justify-center gap-2 py-2 px-3 rounded text-xs sm:text-sm font-medium transition-colors ${
          mode === 'upload'
            ? 'bg-white dark:bg-[#232830] text-[#1f3a5f] dark:text-blue-300 border border-[#e2e2de] dark:border-[#2c3138] font-semibold'
            : 'text-[#5a6065] hover:text-[#1a1c1b] dark:hover:text-slate-200'
        }`}
      >
        <Upload className="w-4 h-4 shrink-0" />
        <span>Importer une photo</span>
      </button>
    </div>
  );
}
