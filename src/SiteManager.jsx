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
        setNewSite(prev => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6)
        }));
        setLocating(false);
      },
      function () {
        alert('Please allow GPS permissions in your browser.');
        setLocating(false);
      },
      { enableHighAccuracy: true }
    );
  }

  function handleMapLinkPaste(text) {
    const match = text.match(/[@?](?:q=)?(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (match) {
      setNewSite(prev => ({ ...prev, latitude: match[1], longitude: match[2] }));
    }
  }

  async function addSite(e) {
    e.preventDefault();
    if (!newSite.latitude || !newSite.longitude) {
      alert('Tap "Use My Current GPS" or paste a Google Maps link first.');
      return;
    }
    await supabase.from('sites').insert({
      name: newSite.name,
      latitude: parseFloat(newSite.latitude),
      longitude: parseFloat(newSite.longitude),
      radius_meters: parseInt(newSite.radius_meters)
    });
    setNewSite({ name: '', latitude: '', longitude: '', radius_meters: 100 });
    onRefresh();
  }

  async function deleteSite(id) {
    if (!confirm('Remove this job site?')) return;
    await supabase.from('sites').delete().eq('id', id);
    onRefresh();
  }

  return el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-3' },
    el('h2', { className: 'font-bold text-sm text-slate-900 flex items-center gap-1.5' },
      el(MapPin, { size: 16, className: 'text-blue-600' }), ' Manage Job Sites'
    ),
    el('form', { onSubmit: addSite, className: 'space-y-2.5 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200/60' },
      el('input', {
        placeholder: 'Site Name (e.g. Pasir Ris Site A)',
        required: true,
        value: newSite.name,
        onChange: function (e) { setNewSite({ ...newSite, name: e.target.value }); },
        className: 'w-full bg-white border border-slate-200 rounded-lg p-2.5 font-medium'
      }),
      el('div', { className: 'grid grid-cols-2 gap-2' },
        el('button', {
          type: 'button',
          onClick: grabCurrentGps,
          className: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg py-2 px-2 font-semibold flex items-center justify-center gap-1'
        }, el(Crosshair, { size: 14 }), locating ? 'Getting GPS...' : 'Use My Current GPS'),
        el('input', {
          placeholder: 'Or paste Google Maps link',
          onChange: function (e) { handleMapLinkPaste(e.target.value); },
          className: 'bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-xs'
        })
      ),
      newSite.latitude && el('div', { className: 'text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg font-medium' },
        `Pin Locked: ${newSite.latitude}, ${newSite.longitude}`
      ),
      el('div', { className: 'flex gap-2 items-center' },
        el('div', { className: 'flex-1 flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5' },
          el('span', { className: 'text-slate-500' }, 'Radius (m):'),
          el('input', {
            type: 'number',
            required: true,
            value: newSite.radius_meters,
            onChange: function (e) { setNewSite({ ...newSite, radius_meters: e.target.value }); },
            className: 'w-16 text-right font-bold text-slate-900 focus:outline-none'
          })
        ),
        el('button', {
          type: 'submit',
          className: 'bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 font-semibold flex items-center gap-1 shadow-sm'
        }, el(Plus, { size: 14 }), ' Add Site')
      )
    ),
    el('div', { className: 'divide-y divide-slate-100 text-xs' },
      sites.map(function (s) {
        return el('div', { key: s.id, className: 'py-2.5 flex justify-between items-center' },
          el('div', null,
            el('div', { className: 'font-bold text-slate-800' }, s.name),
            el('div', { className: 'text-slate-400 text-[11px]' }, `Radius: ${s.radius_meters}m • ${s.latitude}, ${s.longitude}`)
          ),
          el('button', {
            onClick: function () { deleteSite(s.id); },
            className: 'text-slate-400 hover:text-rose-600 p-1.5'
          }, el(Trash2, { size: 14 }))
        );
      })
    )
  );
}
