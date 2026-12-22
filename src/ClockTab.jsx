import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import CameraBox from './CameraBox';
import { MapPin, RefreshCw, History } from 'lucide-react';

const el = React.createElement;

function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function ClockTab({ profile }) {
  const [now, setNow] = useState(new Date());
  const [coords, setCoords] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const [allSites, setAllSites] = useState([]);
  const [openLog, setOpenLog] = useState(null);
  const [myLogs, setMyLogs] = useState([]);
  const [selfieBlob, setSelfieBlob] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(function () {
    const t = setInterval(function () { setNow(new Date()); }, 1000);
    loadData();
    refreshGps();
    return function () { clearInterval(t); };
  }, []);

  async function loadData() {
    const { data: s } = await supabase.from('sites').select('*');
    if (s) setAllSites(s);
    const { data } = await supabase.from('attendance_logs')
      .select('*, sites(name)').eq('user_id', profile.id)
      .order('clock_in', { ascending: false }).limit(10);
    if (data) {
      setMyLogs(data);
      setOpenLog(data.find(function (d) { return !d.clock_out; }) || null);
    }
  }

  function refreshGps() {
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      function (pos) { setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }); },
      function () { setGpsError('Please enable GPS location permissions.'); },
      { enableHighAccuracy: true }
    );
  }

  let activeSite = profile.sites;
  let distance = null;
  if (coords) {
    if (profile.assigned_site_id && profile.sites) {
      distance = Math.round(getDistanceMeters(coords.lat, coords.lng, activeSite.latitude, activeSite.longitude));
    } else if (!profile.assigned_site_id && allSites.length > 0) {
      let best = null;
      allSites.forEach(function (s) {
        const d = Math.round(getDistanceMeters(coords.lat, coords.lng, s.latitude, s.longitude));
        if (!best || d < best.dist) best = { site: s, dist: d };
      });
      if (best) { activeSite = best.site; distance = best.dist; }
    }
  }

  const withinFence = distance !== null && activeSite && distance <= activeSite.radius_meters;
  const todayStr = now.toDateString();
  const todayLog = openLog || myLogs.find(function (l) { return new Date(l.clock_in).toDateString() === todayStr; });
  const fmt = function (iso) { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };

  let statusBadge = el('div', { className: 'mt-2.5 inline-block bg-slate-100 text-slate-600 text-[11px] font-semibold px-3 py-1 rounded-full' }, 'Not clocked in yet today');
  if (todayLog && !todayLog.clock_out) {
    statusBadge = el('div', { className: 'mt-2.5 inline-block bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-semibold px-3 py-1 rounded-full' },
      `Clocked in today at ${fmt(todayLog.clock_in)} • Not clocked out yet`
    );
  } else if (todayLog && todayLog.clock_out) {
    statusBadge = el('div', { className: 'mt-2.5 inline-block bg-blue-50 text-blue-700 border border-blue-200/70 text-[11px] font-semibold px-3 py-1 rounded-full' },
      `Clocked in ${fmt(todayLog.clock_in)} • Clocked out today at ${fmt(todayLog.clock_out)}`
    );
  }

  async function handlePunch() {
    if (!withinFence || !selfieBlob || !activeSite) return;
    setSubmitting(true);
    const fileName = `${profile.id}/${Date.now()}.jpg`;
    await supabase.storage.from('selfies').upload(fileName, selfieBlob);
    const { data: { publicUrl } } = supabase.storage.from('selfies').getPublicUrl(fileName);

    if (!openLog) {
      const [sh, sm] = profile.shift_start.split(':').map(Number);
      const shiftStartToday = new Date();
      shiftStartToday.setHours(sh, sm + profile.grace_minutes, 0, 0);
      await supabase.from('attendance_logs').insert({
        user_id: profile.id, site_id: activeSite.id,
        in_lat: coords.lat, in_lng: coords.lng, in_selfie_url: publicUrl,
        status: new Date() > shiftStartToday ? 'Late' : 'On Time'
      });
    } else {
      const inTime = new Date(openLog.clock_in);
      const outTime = new Date();
      const netWorkMins = Math.max(0, (outTime - inTime) / 60000 - profile.break_minutes);
      const [sh, sm] = profile.shift_start.split(':').map(Number);
      const [eh, em] = profile.shift_end.split(':').map(Number);
      const scheduledNetMins = Math.max(0, ((eh * 60 + em) - (sh * 60 + sm)) - profile.break_minutes);
      const regHours = +(Math.min(netWorkMins, scheduledNetMins) / 60).toFixed(2);
      const otHours = +(Math.max(0, netWorkMins - scheduledNetMins) / 60).toFixed(2);

      await supabase.from('attendance_logs').update({
        clock_out: outTime.toISOString(), out_selfie_url: publicUrl,
        regular_hours: regHours, ot_hours: otHours,
        ot_status: otHours > 0 ? 'Pending' : 'None'
      }).eq('id', openLog.id);
    }

    setSelfieBlob(null);
    setSelfiePreview('');
    await loadData();
    setSubmitting(false);
  }

  return el('div', { className: 'space-y-4' },
    el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 text-center' },
      el('div', { className: 'text-3xl font-mono font-bold text-slate-900' }, now.toLocaleTimeString('en-SG')),
      el('div', { className: 'text-xs text-slate-500 mt-1' }, `${now.toDateString()} • Shift ${profile.shift_start.slice(0, 5)} – ${profile.shift_end.slice(0, 5)}`),
      statusBadge
    ),
    el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-2' },
      el('div', { className: 'flex justify-between items-center' },
        el('span', { className: 'text-xs font-semibold text-slate-600 flex items-center gap-1.5' }, el(MapPin, { size: 15, className: 'text-blue-600' }), ' GPS Geofence Check'),
        el('button', { type: 'button', onClick: refreshGps, className: 'text-xs text-blue-600 font-semibold flex items-center gap-1' }, el(RefreshCw, { size: 12 }), ' Refresh')
      ),
      gpsError && el('p', { className: 'text-xs text-rose-600' }, gpsError),
      activeSite && !gpsError && el('div', {
        className: `text-xs p-3 rounded-xl flex items-center justify-between ${withinFence ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`
      },
        el('span', null, distance !== null ? `${distance}m from ${activeSite.name}` : 'Locating GPS...'),
        el('span', { className: 'font-bold' }, withinFence ? `Within ${activeSite.radius_meters}m` : `Must be ≤ ${activeSite.radius_meters}m`)
      )
    ),
    el(CameraBox, { preview: selfiePreview, employeeName: profile.full_name, siteName: activeSite?.name, onCapture: function (b, u) { setSelfieBlob(b); setSelfiePreview(u); } }),
    el('button', {
      disabled: !withinFence || !selfieBlob || submitting,
      onClick: handlePunch,
      className: `w-full py-3.5 rounded-2xl font-bold text-white text-sm shadow-md ${openLog ? 'bg-rose-600' : 'bg-emerald-600'} disabled:opacity-40`
    }, submitting ? 'Saving Record...' : openLog ? 'Clock Out Now' : 'Clock In Now'),
    el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-2' },
      el('h3', { className: 'font-bold text-xs text-slate-700 flex items-center gap-1.5' }, el(History, { size: 14, className: 'text-blue-600' }), ' My Recent Shifts'),
      el('div', { className: 'divide-y divide-slate-100 text-xs' },
        myLogs.map(function (log) {
          return el('div', { key: log.id, className: 'py-2 flex justify-between items-center' },
            el('div', null,
              el('div', { className: 'font-semibold text-slate-800' }, new Date(log.clock_in).toLocaleDateString('en-SG'), ' • ', log.status),
              el('div', { className: 'text-slate-400 text-[11px]' }, `${fmt(log.clock_in)} – ${log.clock_out ? fmt(log.clock_out) : 'Active'}`)
            ),
            el('div', { className: 'text-right font-mono' },
              el('span', { className: 'font-semibold' }, `${log.regular_hours}h`),
              log.ot_hours > 0 && el('span', { className: `ml-1.5 font-bold ${log.ot_status === 'Approved' ? 'text-emerald-600' : log.ot_status === 'Rejected' ? 'text-rose-500 line-through' : 'text-amber-600'}` },
                `+${log.ot_hours}h (${log.ot_status})`
              )
            )
          );
        })
      )
    )
  );
}
