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
      alert('Camera access is required for identity verification.');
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

    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(0, 412, 480, 68);
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${employeeName || 'OPERATOR'} • ${siteName || 'SITE'}`, 14, 438);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText(new Date().toLocaleString('en-SG'), 14, 462);

    canvas.toBlob(function (blob) {
      onCapture(blob, URL.createObjectURL(blob));
      vid.srcObject.getTracks().forEach(function (t) { t.stop(); });
      setCameraOn(false);
    }, 'image/jpeg', 0.85);
  }

  return el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3 text-center' },
    el('div', { className: 'text-xs font-bold text-slate-300 text-left flex items-center gap-1.5 uppercase tracking-wider' },
      el(Camera, { size: 15, className: 'text-cyan-400' }), ' Biometric Face Scan'
    ),
    cameraOn && el('div', { className: 'space-y-2.5' },
      el('video', {
        ref: videoRef,
        autoPlay: true,
        playsInline: true,
        className: 'w-52 h-52 mx-auto rounded-2xl object-cover bg-black border-2 border-cyan-400/60'
      }),
      el('button', {
        type: 'button',
        onClick: takePhoto,
        className: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs px-5 py-2.5 rounded-xl font-black tracking-wide shadow'
      }, 'LOCK SCAN')
    ),
    preview && el('img', {
      src: preview,
      alt: 'Selfie',
      className: 'w-52 h-52 mx-auto rounded-2xl object-cover border-2 border-emerald-400/60'
    }),
    !cameraOn && el('button', {
      type: 'button',
      onClick: startCamera,
      className: 'w-full border border-dashed border-cyan-500/40 hover:bg-slate-800/80 py-3 rounded-xl text-xs font-bold text-cyan-300 tracking-wide'
    }, preview ? 'RETAKE FACE SCAN' : 'ACTIVATE CAMERA SCAN')
  );
}
