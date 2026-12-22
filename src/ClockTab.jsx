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

  // Match assigned site, OR find nearest site if set to Floater (assigned_site_id is null)
  let activeSite = profile.sites;
  let distance = null;

  if (coords) {
    if (profile.assigned_site_id && profile.sites) {
      activeSite = profile.sites;
      distance = Math.round(getDistanceMeters(coords.lat, coords.lng, activeSite.latitude, activeSite.longitude));
    } else if (!profile.assigned_site_id && allSites.length > 0) {
      let best = null;
      allSites.forEach(function (s) {
        const d = Math.round(getDistanceMeters(coords.lat, coords.lng, s.latitude, s.longitude));
        if (!best || d < best.dist) best = { site: s, dist: d };
      });
      if (best) {
        activeSite = best.site;
        distance = best.dist;
      }
    }
  }

  const withinFence = distance !== null && activeSite && distance <= activeSite.radius_meters;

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
      const isLate = new Date() > shiftStartToday;

      await supabase.from('attendance_logs').insert({
        user_id: profile.id,
        site_id: activeSite.id,
        in_lat: coords.lat,
        in_lng: coords.lng,
        in_selfie_url: publicUrl,
        status: isLate ? 'Late' : 'On Time'
      });
    } else {
      const inTime = new Date(openLog.clock_in);
      const outTime = new Date();
      const totalMins = Math.max(0, (outTime - inTime) / 60000);
      const netWorkMins = Math.max(0, totalMins - profile.break_minutes);

      const [sh, sm] = profile.shift_start.split(':').map(Number);
      const [eh, em] = profile.shift_end.split(':').map(Number);
      const scheduledNetMins = Math.max(0, ((eh * 60 + em) - (sh * 60 + sm)) - profile.break_minutes);

      const regHours = +(Math.min(netWorkMins, scheduledNetMins) / 60).toFixed(2);
      const otHours = +(Math.max(0, netWorkMins - scheduledNetMins) / 60).toFixed(2);

      await supabase.from('attendance_logs').update({
        clock_out: outTime.toISOString(),
        out_selfie_url: publicUrl,
        regular_hours: regHours,
        ot_hours: otHours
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
      el('div', { className: 'text-xs text-slate-500 mt-1' },
        `${now.toDateString()} • Shift ${profile.shift_start.slice(0, 5)} – ${profile.shift_end.slice(0, 5)}`
      ),
      openLog && el('div', { className: 'mt-2 inline-block bg-emerald-50 text-emerald-700 text-[11px] font-semibold px-3 py-1 rounded-full' },
        `Clocked in at ${new Date(openLog.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      )
    ),
    el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-2' },
      el('div', { className: 'flex justify-between items-center' },
        el('span', { className: 'text-xs font-semibold text-slate-600 flex items-center gap-1.5' },
          el(MapPin, { size: 15, className: 'text-blue-600' }), ' GPS Geofence Check'
        ),
        el('button', {
          type: 'button',
          onClick: refreshGps,
          className: 'text-xs text-blue-600 font-semibold flex items-center gap-1'
        }, el(RefreshCw, { size: 12 }), ' Refresh')
      ),
      !activeSite && !gpsError && el('p', { className: 'text-xs text-amber-600 font-medium' }, 'Locating nearest active site...'),
      gpsError && el('p', { className: 'text-xs text-rose-600' }, gpsError),
      activeSite && !gpsError && el('div', {
        className: `text-xs p-3 rounded-xl flex items-center justify-between ${withinFence ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-amber-50 text-amber-700 border border-amber-200/60'}`
      },
        el('span', null, distance !== null ? `${distance}m from ${activeSite.name}` : 'Locating GPS...'),
        el('span', { className: 'font-bold' }, withinFence ? `Within ${activeSite.radius_meters}m` : `Must be ≤ ${activeSite.radius_meters}m`)
      )
    ),
    el(CameraBox, {
      preview: selfiePreview,
      employeeName: profile.full_name,
      siteName: activeSite?.name,
      onCapture: function (blob, url) { setSelfieBlob(blob); setSelfiePreview(url); }
    }),
    el('button', {
      disabled: !withinFence || !selfieBlob || submitting,
      onClick: handlePunch,
      className: `w-full py-3.5 rounded-2xl font-bold text-white text-sm shadow-md transition ${openLog ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'} disabled:opacity-40`
    }, submitting ? 'Saving Record...' : openLog ? 'Clock Out Now' : 'Clock In Now'),
    el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-2.5' },
      el('h3', { className: 'font-bold text-xs text-slate-700 flex items-center gap-1.5' },
        el(History, { size: 14, className: 'text-blue-600' }), ' My Recent Shifts'
      ),
      el('div', { className: 'divide-y divide-slate-100 text-xs' },
        myLogs.length === 0 && el('p', { className: 'text-slate-400 py-2 text-center' }, 'No shifts recorded yet.'),
        myLogs.map(function (log) {
          return el('div', { key: log.id, className: 'py-2 flex justify-between items-center' },
            el('div', null,
              el('div', { className: 'font-semibold text-slate-800' }, new Date(log.clock_in).toLocaleDateString('en-SG'), ' • ', log.status),
              el('div', { className: 'text-slate-400 text-[11px]' },
                `${log.sites?.name || ''} • ${new Date(log.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${log.clock_out ? new Date(log.clock_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Active'}`
              )
            ),
            el('div', { className: 'text-right font-mono' },
              el('span', { className: 'font-semibold text-slate-700' }, `${log.regular_hours}h`),
              log.ot_hours > 0 && el('span', { className: 'ml-1.5 text-blue-600 font-bold' }, `+${log.ot_hours}h OT`)
            )
          );
        })
      )
    )
  );
}
