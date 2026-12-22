import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';

const el = React.createElement;

export default function PrivateImg({ pathOrUrl, alt, className, clickable }) {
  const [signedUrl, setSignedUrl] = useState('');

  useEffect(function () {
    if (!pathOrUrl) return;
    // Extract relative storage path whether stored as path or full URL
    let filePath = pathOrUrl;
    if (pathOrUrl.includes('/selfies/')) {
      filePath = pathOrUrl.split('/selfies/')[1];
    }
    supabase.storage.from('selfies').createSignedUrl(filePath, 3600)
      .then(function ({ data }) {
        if (data?.signedUrl) setSignedUrl(data.signedUrl);
      });
  }, [pathOrUrl]);

  const imgEl = el('img', {
    src: signedUrl || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    alt: alt || 'Selfie',
    className: `${className} bg-slate-800`
  });

  if (clickable && signedUrl) {
    return el('a', { href: signedUrl, target: '_blank', rel: 'noreferrer' }, imgEl);
  }
  return imgEl;
}
