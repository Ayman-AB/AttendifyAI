'use client';
import React, {useState, useRef, useCallback}  from 'react';
import Webcam from 'react-webcam';

interface WebCaptureProps{
    onCapture:(file:File,previewUrl: string)=>void;
    onreset?:()=> void;
}
const base64ToFile = (base64String: string, filename = `presence_${Date.now()}.jpg`): File => {
const arr = base64String.split(',');
const mimeMatch = arr[0].match(/:(.*?);/);
const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
const bstr = atob(arr[1]);
let n = bstr.length;
const u8arr = new Uint8Array(n);
while(n--){
   u8arr[n]=bstr.charCodeAt(n); 
}
return new File([u8arr],filename,{type:mime});
};
export default function WebcamCapture({onCapture,onReset}:WebcamCaptureProps){
    const webcamRef = useRef<Webcam>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [isCameraReady, setIsCameraReady] = useState<boolean>(false);
    const [cameraError, setCameraErro]
    };
const videoConstraints: MediaTrackConstraints = {
    width: 1280,
    height: 720,
    facingMode: 'user',
};
// Action : Capturer une photo depuis le flux vidéo
  const handleCapture = useCallback(() => {
    if (!webcamRef.current) return;

    // 1. Prend une capture d'écran en base64 (JPEG)
    const imageSrc = webcamRef.current.getScreenshot();

    if (imageSrc) {
      // 2. Affiche l'aperçu figé à l'écran
      setPreviewImage(imageSrc);

      // 3. Convertit le base64 en objet File binaire pour le backend
      const imageFile = base64ToFile(imageSrc);

      // 4. Transmet le File au composant parent
      onCapture(imageFile, imageSrc);
    }
  }, [onCapture]);

  // Action : Reprendre la photo (réactive le flux live)
  const handleRetake = () => {
    setPreviewImage(null);
    if (onReset) onReset();
  };

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center">
      {/* CONTENEUR VIDÉO / APERÇU */}
      <div className="relative w-full aspect-video bg-slate-900 rounded-2xl overflow-hidden shadow-inner border border-slate-800 flex items-center justify-center">
        
        {/* CAS 1 : Une photo a été capturée -> on affiche l'image figée */}
        {previewImage ? (
          <>
            <img
              src={previewImage}
              alt="Capture de présence"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3 bg-emerald-600/90 backdrop-blur-sm text-white text-xs font-bold px-3 py-1 rounded-full shadow">
              ✓ Photo capturée
            </div>
          </>
        ) : cameraError ? (
          
          /* CAS 2 : Erreur d'accès à la caméra */
          <div className="p-6 text-center text-red-400">
            <p className="font-semibold text-base mb-1">⚠️ Caméra indisponible</p>
            <p className="text-xs text-slate-400">{cameraError}</p>
          </div>
        ) : (
          
          /* CAS 3 : Flux vidéo en direct (LIVE) */
          <>
            {/* Message pendant l'initialisation de la webcam */}
            {!isCameraReady && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm animate-pulse">
                Activation de la caméra...
              </div>
            )}

            {/* Flux Webcam */}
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
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/60 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/10">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping absolute" />
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 relative" />
                <span>LIVE</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* BOUTONS D'ACTION */}
      <div className="w-full mt-4">
        {previewImage ? (
          <button
            type="button"
            onClick={handleRetake}
            className="w-full py-3 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            🔄 Reprendre la photo
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCapture}
            disabled={!isCameraReady || !!cameraError}
            className="w-full py-3 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-md transition flex items-center justify-center gap-2"
          >
            📸 Capturer
          </button>
        )}
      </div>
    </div>
  );

