import React, { useState } from 'react';
import { supabase } from './supabase';
import { MapPin, Crosshair, Plus, Trash2 } from 'lucide-react';

const el = React.createElement;

export default function SiteManager({ sites, onRefresh }) {
  const [newSite, setNewSite] = useState({ name: '', latitude: '', longitude: '', radius_meters: 100 });
  const [locating, setLocating] = useState(false);

  function grabCurrentGps() {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        setNewSite(prev => ({ ...prev, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
      },
      function () { alert('Please allow GPS permissions in your browser.'); setLocating(false); },
      { enableHighAccuracy: true }
    );
  }

  function handleMapLinkPaste(text) {
    const match = text.match(/[@?](?:q=)?(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (match) setNewSite(prev => ({ ...prev, latitude: match[1], longitude: match[2] }));
  }

  async function addSite(e) {
    e.preventDefault();
    if (!newSite.latitude || !newSite.longitude) { alert('Tap "Use My Current GPS" or paste a Google Maps link first.'); return; }
    await supabase.from('sites').insert({
      name: newSite.name, latitude: parseFloat(newSite.latitude), longitude: parseFloat(newSite.longitude), radius_meters: parseInt(newSite.radius_meters)
    });
    setNewSite({ name: '', latitude: '', longitude: '', radius_meters: 100 });
    onRefresh();
  }

  async function deleteSite(id) {
    if (!confirm('Remove this job site?')) return;
    await supabase.from('sites').delete().eq('id', id);
    onRefresh();
  }

  return el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3' },
    el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
      el(MapPin, { size: 16, className: 'text-cyan-400' }), ' Manage Job Sites'
    ),
    el('form', { onSubmit: addSite, className: 'space-y-2.5 text-xs bg-slate-950 p-3 rounded-xl border border-slate-800' },
      el('input', {
        placeholder: 'Site Name (e.g. Pasir Ris Site A)', required: true, value: newSite.name,
        onChange: function (e) { setNewSite({ ...newSite, name: e.target.value }); },
        className: 'w-full bg-slate-900 border border-slate-800 text-white rounded-lg p-2.5 font-medium'
      }),
      el('div', { className: 'grid grid-cols-2 gap-2' },
        el('button', {
          type: 'button', onClick: grabCurrentGps,
          className: 'bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 rounded-lg py-2 px-2 font-semibold flex items-center justify-center gap-1'
        }, el(Crosshair, { size: 14 }), locating ? 'Getting GPS...' : 'Use My Current GPS'),
        el('input', {
          placeholder: 'Or paste Google Maps link', onChange: function (e) { handleMapLinkPaste(e.target.value); },
          className: 'bg-slate-900 border border-slate-800 text-white rounded-lg px-2.5 py-2 text-xs'
        })
      ),
      newSite.latitude && el('div', { className: 'text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1.5 rounded-lg font-medium' },
        `Pin Locked: ${newSite.latitude}, ${newSite.longitude}`
      ),
      el('div', { className: 'flex gap-2 items-center' },
        el('div', { className: 'flex-1 flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5' },
          el('span', { className: 'text-slate-400' }, 'Radius (m):'),
          el('input', {
            type: 'number', required: true, value: newSite.radius_meters,
            onChange: function (e) { setNewSite({ ...newSite, radius_meters: e.target.value }); },
            className: 'w-16 text-right font-bold bg-transparent text-white focus:outline-none'
          })
        ),
        el('button', {
          type: 'submit',
          className: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg px-4 py-2 font-bold flex items-center gap-1'
        }, el(Plus, { size: 14 }), ' Add Site')
      )
    ),
    el('div', { className: 'divide-y divide-slate-800 text-xs' },
      sites.map(function (s) {
        return el('div', { key: s.id, className: 'py-2.5 flex justify-between items-center' },
          el('div', null,
            el('div', { className: 'font-bold text-slate-200' }, s.name),
            el('div', { className: 'text-slate-500 text-[11px]' }, `Radius: ${s.radius_meters}m • ${s.latitude}, ${s.longitude}`)
          ),
          el('button', { onClick: function () { deleteSite(s.id); }, className: 'text-slate-500 hover:text-rose-400 p-1.5' }, el(Trash2, { size: 14 }))
        );
      })
    )
  );
}
