import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import AdminTab from './AdminTab';
import CameraBox from './CameraBox';
import { MapPin, Clock, Shield, LogOut } from 'lucide-react';

function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState('clock');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) loadProfile(session.user.id);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setSession(session);
      if (session) loadProfile(session.user.id);
      else setProfile(null);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadProfile(userId) {
    const { data } = await supabase.from('profiles').select('*, sites(*)').eq('id', userId).single();
    if (data) setProfile(data);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-900">
        <form onSubmit={handleLogin} className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl space-y-4">
          <h1 className="text-xl font-bold text-slate-900 text-center">SiteCheck Attendance</h1>
          <p className="text-xs text-slate-500 text-center">Sign in with your company credentials</p>
          {authError && <div className="text-xs bg-red-50 text-red-600 p-2 rounded">{authError}</div>}
          <input type="email" placeholder="Email" required value={email} onChange={e => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm" />
          <input type="password" placeholder="Password" required value={password} onChange={e => setPassword(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm" />
          <button type="submit" className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold text-sm">
            Sign In
          </button>
        </form>
      </div>
    );
  }

  if (!profile) return <div className="p-8 text-center text-sm text-slate-500">Loading profile...</div>;

  return (
    <div className="min-h-screen pb-20 max-w-lg mx-auto bg-slate-50">
      <header className="bg-slate-900 text-white px-4 py-3 flex justify-between items-center sticky top-0 z-10">
        <div>
          <div className="font-bold text-sm">{profile.full_name}</div>
          <div className="text-xs text-slate-400">{profile.sites?.name || 'No Site Assigned'}</div>
        </div>
        <button onClick={() => supabase.auth.signOut()} className="text-slate-300 hover:text-white p-1">
          <LogOut size={18} />
        </button>
      </header>

      <main className="p-4">
        {activeTab === 'clock' ? (
          <ClockTab profile={profile} />
        ) : (
          profile.role === 'admin' && <AdminTab />
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around py-2 max-w-lg mx-auto">
        <button onClick={() => setActiveTab('clock')}
          className={`flex flex-col items-center text-xs font-medium px-6 py-1 ${activeTab === 'clock' ? 'text-blue-600' : 'text-slate-400'}`}>
          <Clock size={20} />
          <span className="mt-1">Clock In/Out</span>
        </button>
        {profile.role === 'admin' && (
          <button onClick={() => setActiveTab('admin')}
            className={`flex flex-col items-center text-xs font-medium px-6 py-1 ${activeTab === 'admin' ? 'text-blue-600' : 'text-slate-400'}`}>
            <Shield size={20} />
            <span className="mt-1">Admin</span>
          </button>
        )}
      </nav>
    </div>
  );
}

function ClockTab({ profile }) {
  const [now, setNow] = useState(new Date());
  const [coords, setCoords] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const [openLog, setOpenLog] = useState(null);
  const [selfieBlob, setSelfieBlob] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    fetchOpenLog();
    refreshGps();
    return () => clearInterval(t);
  }, []);

  async function fetchOpenLog() {
    const { data } = await supabase.from('attendance_logs')
      .select('*').eq('user_id', profile.id).is('clock_out', null).maybeSingle();
    setOpenLog(data);
  }

  function refreshGps() {
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      pos => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setGpsError('Please enable GPS location permissions.'),
      { enableHighAccuracy: true }
    );
  }

  const site = profile.sites;
  const distance = (coords && site) ? Math.round(getDistanceMeters(coords.lat, coords.lng, site.latitude, site.longitude)) : null;
  const withinFence = distance !== null && site && distance <= site.radius_meters;

  async function handlePunch() {
    if (!withinFence || !selfieBlob) return;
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
        site_id: site.id,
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
    await fetchOpenLog();
    setSubmitting(false);
  }

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl shadow-sm border text-center">
        <div className="text-3xl font-mono font-bold text-slate-900">{now.toLocaleTimeString()}</div>
        <div className="text-xs text-slate-500 mt-1">
          {now.toDateString()} • Shift: {profile.shift_start.slice(0, 5)} - {profile.shift_end.slice(0, 5)}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-xs font-semibold text-slate-600 flex items-center gap-1">
            <MapPin size={14} /> GPS Geofence Check
          </span>
          <button onClick={refreshGps} className="text-xs text-blue-600 font-medium">Refresh GPS</button>
        </div>
        {gpsError ? (
          <p className="text-xs text-red-600">{gpsError}</p>
        ) : (
          <div className={`text-xs p-2.5 rounded-lg flex items-center justify-between ${withinFence ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
            <span>{distance !== null ? `${distance}m from ${site?.name}` : 'Locating...'}</span>
            <span className="font-bold">{withinFence ? `Within ${site?.radius_meters}m` : `Must be ≤ ${site?.radius_meters}m`}</span>
          </div>
        )}
      </div>

      <CameraBox
        preview={selfiePreview}
        onCapture={(blob, url) => {
          setSelfieBlob(blob);
          setSelfiePreview(url);
        }}
      />

      <button
        disabled={!withinFence || !selfieBlob || submitting}
        onClick={handlePunch}
        className={`w-full py-3.5 rounded-xl font-bold text-white text-sm shadow ${openLog ? 'bg-rose-600' : 'bg-emerald-600'} disabled:opacity-40`}
      >
        {submitting ? 'Saving...' : openLog ? 'Clock Out Now' : 'Clock In Now'}
      </button>
    </div>
  );
}
