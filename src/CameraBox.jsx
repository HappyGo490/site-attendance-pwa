import React, { useRef, useState } from 'react';
import { Camera } from 'lucide-react';

const el = React.createElement;

export default function CameraBox({ preview, onCapture, employeeName, siteName }) {
  const videoRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);

  async function startCamera() {
    onCapture(null, '');
    setCameraOn(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (e) {
      alert('Camera access is required for selfie verification.');
      setCameraOn(false);
    }
  }

  function takePhoto() {
    const vid = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(vid, 0, 0, 480, 480);

    // Burn tamper-proof timestamp & site watermark onto bottom of photo
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, 412, 480, 68);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${employeeName || 'Staff'} • ${siteName || 'Site'}`, 14, 438);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '13px monospace';
    ctx.fillText(new Date().toLocaleString('en-SG'), 14, 462);

    canvas.toBlob(function (blob) {
      onCapture(blob, URL.createObjectURL(blob));
      vid.srcObject.getTracks().forEach(function (t) { t.stop(); });
      setCameraOn(false);
    }, 'image/jpeg', 0.85);
  }

  return el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-3 text-center' },
    el('div', { className: 'text-xs font-semibold text-slate-600 text-left flex items-center gap-1.5' },
      el(Camera, { size: 15, className: 'text-blue-600' }), ' Live Selfie Verification'
    ),
    cameraOn && el('div', { className: 'space-y-2.5' },
      el('video', {
        ref: videoRef,
        autoPlay: true,
        playsInline: true,
        className: 'w-52 h-52 mx-auto rounded-2xl object-cover bg-black shadow-inner'
      }),
      el('button', {
        type: 'button',
        onClick: takePhoto,
        className: 'bg-blue-600 hover:bg-blue-700 text-white text-xs px-5 py-2.5 rounded-xl font-semibold shadow-sm'
      }, 'Capture Photo')
    ),
    preview && el('img', {
      src: preview,
      alt: 'Selfie',
      className: 'w-52 h-52 mx-auto rounded-2xl object-cover border border-slate-200 shadow-sm'
    }),
    !cameraOn && el('button', {
      type: 'button',
      onClick: startCamera,
      className: 'w-full border border-dashed border-slate-300 hover:bg-slate-50 py-3 rounded-xl text-xs font-semibold text-slate-700'
    }, preview ? 'Retake Live Selfie' : 'Open Camera for Selfie')
  );
}
