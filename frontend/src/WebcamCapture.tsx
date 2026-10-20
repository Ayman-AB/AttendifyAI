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
  const [cameraError, setCameraError] = useState<string | null>(null);
}
