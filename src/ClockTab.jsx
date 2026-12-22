import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import CameraBox from './CameraBox';
import { MapPin, RefreshCw, History, CheckCircle2, ShieldAlert } from 'lucide-react';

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

export default function ClockTab({ profile, onPunchComplete }) {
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
      function () { setGpsError('GPS Signal Lost — Enable Location'); },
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
  const finishedToday = Boolean(todayLog && todayLog.clock_out && !openLog);
  const fmt = function (iso) { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };

  let statusBadge = el('div', { className: 'mt-3 inline-block bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-bold px-3.5 py-1 rounded-full' }, '⚪ READY TO DEPLOY (NOT CLOCKED IN)');
  if (todayLog && !todayLog.clock_out) {
    statusBadge = el('div', { className: 'mt-3 inline-block bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold px-3.5 py-1 rounded-full animate-pulse' },
      `🟢 ON DUTY SINCE ${fmt(todayLog.clock_in)} • AWAITING CLOCK OUT`
    );
  } else if (finishedToday) {
    statusBadge = el('div', { className: 'mt-3 inline-block bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[11px] font-bold px-3.5 py-1 rounded-full' },
      `🏁 SHIFT COMPLETE (${fmt(todayLog.clock_in)} – ${fmt(todayLog.clock_out)})`
    );
  }

  async function handlePunch() {
    if (!withinFence || !selfieBlob || !activeSite || finishedToday) return;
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
    if (onPunchComplete) onPunchComplete();
    setSubmitting(false);
  }

  return el('div', { className: 'space-y-4' },
    el('div', { className: 'bg-slate-900 p-5 rounded-3xl border border-slate-800 text-center shadow-lg' },
      el('div', { className: 'text-[10px] font-black tracking-widest uppercase text-cyan-400 mb-1' }, 'DAILY SHIFT QUEST • +150 XP'),
      el('div', { className: 'text-3xl font-mono font-black text-white tracking-wider' }, now.toLocaleTimeString('en-SG')),
      el('div', { className: 'text-xs text-slate-400 mt-1' }, `${now.toDateString()} • Window ${profile.shift_start.slice(0, 5)} – ${profile.shift_end.slice(0, 5)}`),
      statusBadge
    ),
    el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-2.5' },
      el('div', { className: 'flex justify-between items-center' },
        el('span', { className: 'text-xs font-bold text-slate-300 flex items-center gap-1.5' }, el(MapPin, { size: 15, className: 'text-cyan-400' }), ' GEOFENCE RADAR'),
        el('button', { type: 'button', onClick: refreshGps, className: 'text-xs text-cyan-400 font-bold flex items-center gap-1' }, el(RefreshCw, { size: 12 }), ' SCAN')
      ),
      gpsError && el('p', { className: 'text-xs text-rose-400' }, gpsError),
      activeSite && !gpsError && el('div', {
        className: `text-xs p-3 rounded-xl flex items-center justify-between border ${withinFence ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-amber-500/10 border-amber-500/40 text-amber-300'}`
      },
        el('span', null, distance !== null ? `${distance}m from ${activeSite.name}` : 'Acquiring Lock...'),
        el('span', { className: 'font-black' }, withinFence ? `IN ZONE (≤${activeSite.radius_meters}m)` : `OUT OF ZONE (>${activeSite.radius_meters}m)`)
      )
    ),
    finishedToday
      ? el('div', { className: 'bg-slate-900 border border-cyan-500/30 p-5 rounded-2xl text-center space-y-1.5' },
          el('div', { className: 'flex justify-center text-cyan-400' }, el(CheckCircle2, { size: 28 })),
          el('div', { className: 'font-black text-sm text-white' }, 'DAILY SHIFT COMPLETED'),
          el('p', { className: 'text-xs text-slate-400' }, 'You have already clocked in and out today. Double clock-in is locked until tomorrow.')
        )
      : el(CameraBox, { preview: selfiePreview, employeeName: profile.full_name, siteName: activeSite?.name, onCapture: function (b, u) { setSelfieBlob(b); setSelfiePreview(u); } }),
    !finishedToday && el('button', {
      disabled: !withinFence || !selfieBlob || submitting,
      onClick: handlePunch,
      className: `w-full py-4 rounded-2xl font-black text-slate-950 text-sm tracking-wide shadow-lg transition ${openLog ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white' : 'bg-gradient-to-r from-emerald-400 to-cyan-400'} disabled:opacity-30`
    }, submitting ? 'TRANSMITTING...' : openLog ? 'COMPLETE SHIFT (CLOCK OUT)' : 'START SHIFT (CLOCK IN)'),
    el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-2' },
      el('h3', { className: 'font-bold text-xs text-slate-300 flex items-center gap-1.5 uppercase tracking-wider' }, el(History, { size: 14, className: 'text-cyan-400' }), ' Mission Log'),
      el('div', { className: 'divide-y divide-slate-800 text-xs' },
        myLogs.map(function (log) {
          return el('div', { key: log.id, className: 'py-2.5 flex justify-between items-center' },
            el('div', null,
              el('div', { className: 'font-bold text-slate-200' }, new Date(log.clock_in).toLocaleDateString('en-SG'), ' • ', log.status),
              el('div', { className: 'text-slate-500 text-[11px]' }, `${fmt(log.clock_in)} – ${log.clock_out ? fmt(log.clock_out) : 'Active'}`)
            ),
            el('div', { className: 'text-right font-mono' },
              el('span', { className: 'font-bold text-slate-200' }, `${log.regular_hours}h`),
              log.ot_hours > 0 && el('span', { className: `ml-1.5 font-bold ${log.ot_status === 'Approved' ? 'text-emerald-400' : log.ot_status === 'Rejected' ? 'text-rose-400 line-through' : 'text-amber-400'}` },
                `+${log.ot_hours}h (${log.ot_status})`
              )
            )
          );
        })
      )
    )
  );
}
