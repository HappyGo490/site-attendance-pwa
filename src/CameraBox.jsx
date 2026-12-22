import React, { useRef, useState } from 'react';
import { Camera } from 'lucide-react';

export default function CameraBox({ preview, onCapture }) {
  const videoRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);

  async function startCamera() {
    onCapture(null, '');
    setCameraOn(true);
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    if (videoRef.current) videoRef.current.srcObject = stream;
  }

  function takePhoto() {
    const vid = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 480;
    canvas.getContext('2d').drawImage(vid, 0, 0, 480, 480);
    canvas.toBlob(blob => {
      onCapture(blob, URL.createObjectURL(blob));
      vid.srcObject.getTracks().forEach(t => t.stop());
      setCameraOn(false);
    }, 'image/jpeg', 0.8);
  }

  return React.createElement(
    'div',
    { className: 'bg-white p-4 rounded-2xl shadow-sm border space-y-3 text-center' },
    React.createElement(
      'div',
      { className: 'text-xs font-semibold text-slate-600 text-left flex items-center gap-1' },
      React.createElement(Camera, { size: 14 }),
      ' Live Selfie Verification'
    ),
    cameraOn && React.createElement(
      'div',
      { className: 'space-y-2' },
      React.createElement('video', {
        ref: videoRef,
        autoPlay: true,
        playsInline: true,
        className: 'w-48 h-48 mx-auto rounded-xl object-cover bg-black'
      }),
      React.createElement(
        'button',
        { onClick: takePhoto, className: 'bg-blue-600 text-white text-xs px-4 py-2 rounded-lg font-semibold' },
        'Capture Photo'
      )
    ),
    preview && React.createElement('img', {
      src: preview,
      alt: 'Selfie',
      className: 'w-48 h-48 mx-auto rounded-xl object-cover border'
    }),
    !cameraOn && React.createElement(
      'button',
      { onClick: startCamera, className: 'w-full border border-slate-300 py-2.5 rounded-xl text-xs font-semibold text-slate-700' },
      preview ? 'Retake Live Selfie' : 'Open Camera for Selfie'
    )
  );
}
