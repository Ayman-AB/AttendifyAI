'use client';
import { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import Notification from './Notification';

interface WebcamCaptureProps {
  onCapture: (file: File, previewUrl: string) => void;
  onReset?: () => void;
}

const base64ToFile = (base64String: string, filename = `presence_${Date.now()}.jpg`): File => {
  const arr = base64String.split(',');
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
};

export default function WebcamCapture({ onCapture, onReset }: WebcamCaptureProps) {
  const webcamRef = useRef<Webcam>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoConstraints: MediaTrackConstraints = {
    width: 1280,
    height: 720,
    facingMode: 'user',
  };

  const handleCapture = useCallback(() => {
    if (!webcamRef.current) return;

    const imageSrc = webcamRef.current.getScreenshot();

    if (imageSrc) {
      setPreviewImage(imageSrc);
      const imageFile = base64ToFile(imageSrc);
      onCapture(imageFile, imageSrc);
    }
  }, [onCapture]);

  const handleRetake = () => {
    setPreviewImage(null);
    if (onReset) onReset();
  };

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center">
      <div className="relative w-full aspect-video bg-[#1a1c1b] rounded-md overflow-hidden border border-[#e2e2de] dark:border-[#2c3138] flex items-center justify-center">

        {previewImage ? (
          <>
            <img
              src={previewImage}
              alt="Capture de présence"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3 bg-[#2f6b4f] text-white text-xs font-semibold px-2.5 py-1 rounded">
              ✓ Photo capturée
            </div>
          </>
        ) : cameraError ? (
          <>
            <Notification type="error" message={`Caméra indisponible: ${cameraError}`} />
            <div className="p-6 text-center text-rose-400">
              <p className="font-semibold text-base mb-1">Caméra indisponible</p>
            </div>
          </>
        ) : (
          <>
            {!isCameraReady && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-300 text-sm animate-pulse">
                Activation de la caméra...
              </div>
            )}

            <Webcam
              ref={webcamRef}
              audio={false}
              mirrored={true}
              screenshotFormat="image/jpeg"
              screenshotQuality={0.92}
              videoConstraints={videoConstraints}
              onUserMedia={() => {
                setIsCameraReady(true);
                setCameraError(null);
              }}
              onUserMediaError={() => {
                setIsCameraReady(false);
                setCameraError("Veuillez autoriser l'accès à la webcam dans votre navigateur.");
              }}
              className="w-full h-full object-cover"
            />

            {isCameraReady && (
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-[#1a1c1b]/80 text-white text-xs font-semibold px-2.5 py-1 rounded border border-white/15">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping absolute" />
                <span className="w-2 h-2 rounded-full bg-red-600 relative" />
                <span>LIVE</span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="w-full mt-4">
        {previewImage ? (
          <button
            type="button"
            onClick={handleRetake}
            className="w-full btn-secondary py-2.5 px-5 flex items-center justify-center gap-2"
          >
            🔄 Reprendre la photo
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCapture}
            disabled={!isCameraReady || !!cameraError}
            className="w-full btn-primary py-2.5 px-5 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            📸 Capturer
          </button>
        )}
      </div>
    </div>
  );
}
