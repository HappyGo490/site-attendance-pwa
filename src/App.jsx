import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import ClockTab from './ClockTab';
import HoursTab from './HoursTab';
import AdminTab from './AdminTab';
import SupervisorTab from './SupervisorTab';
import { Clock, Calendar, Shield, UserCheck, LogOut, Zap } from 'lucide-react';

const el = React.createElement;

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [activeTab, setActiveTab] = useState('clock');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [xpStats, setXpStats] = useState({ level: 1, xp: 0, streak: 0 });

  useEffect(function () {
    supabase.auth.getSession().then(function ({ data: { session } }) {
      setSession(session);
      if (session) loadProfile(session.user.id);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(function (_e, session) {
      setSession(session);
      if (session) loadProfile(session.user.id);
      else setProfile(null);
    });
    return function () { subscription.unsubscribe(); };
  }, []);

  async function loadProfile(userId) {
    setProfileError('');
    const { data, error } = await supabase.from('profiles').select('*, sites(*)').eq('id', userId).maybeSingle();
    if (error) setProfileError(error.message);
    else if (!data) setProfileError('Profile not found. Contact Admin.');
    else {
      setProfile(data);
      loadXp(userId);
    }
  }

  async function loadXp(userId) {
    const { data } = await supabase.from('attendance_logs').select('status, clock_out').eq('user_id', userId).order('clock_in', { ascending: false }).limit(60);
    if (!data) return;
    let xp = 0;
    let streak = 0;
    let streakOpen = true;
    data.forEach(function (l) {
      if (l.clock_out) xp += 100;
      if (l.status === 'On Time') {
        xp += 50;
        if (streakOpen) streak += 1;
      } else {
        streakOpen = false;
      }
    });
    setXpStats({ level: Math.floor(xp / 500) + 1, xp: xp, streak: streak });
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    const clean = loginId.trim().toLowerCase();
    const authEmail = clean.includes('@') ? clean : `${clean}@sitecheck.local`;
    const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password });
    if (error) setAuthError('Invalid username or password.');
  }

  if (!session) {
    return el('div', { className: 'min-h-screen flex items-center justify-center p-4 bg-slate-950 text-white' },
      el('form', { onSubmit: handleLogin, className: 'bg-slate-900 border border-cyan-500/30 w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4' },
        el('div', { className: 'flex justify-center' },
          el('div', { className: 'bg-cyan-500/10 border border-cyan-400/40 p-3 rounded-2xl text-cyan-400' }, el(Zap, { size: 28 }))
        ),
        el('h1', { className: 'text-xl font-black tracking-wide text-center text-white' }, 'SITECHECK OPS'),
        el('p', { className: 'text-xs text-slate-400 text-center' }, 'Enter Operator Credentials to Begin Shift'),
        authError && el('div', { className: 'text-xs bg-rose-500/20 border border-rose-500/40 text-rose-300 p-2.5 rounded-xl' }, authError),
        el('input', {
          type: 'text', placeholder: 'Operator Username', autoCapitalize: 'none', autoCorrect: 'off',
          required: true, value: loginId, onChange: function (e) { setLoginId(e.target.value); },
          className: 'w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-xl px-3.5 py-3 text-sm text-white outline-none'
        }),
        el('input', {
          type: 'password', placeholder: 'Passcode', required: true, value: password,
          onChange: function (e) { setPassword(e.target.value); },
          className: 'w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-xl px-3.5 py-3 text-sm text-white outline-none'
        }),
        el('button', { type: 'submit', className: 'w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 py-3 rounded-xl font-black text-sm tracking-wide shadow-lg shadow-cyan-500/20' }, 'DEPLOY TO SITE')
      )
    );
  }

  if (!profile) {
    return el('div', { className: 'min-h-screen bg-slate-950 text-slate-400 flex flex-col items-center justify-center p-6 text-center space-y-4' },
      el('div', { className: 'text-sm' }, profileError || 'Initializing HUD...'),
      el('button', { onClick: function () { supabase.auth.signOut(); }, className: 'bg-slate-800 text-white text-xs px-4 py-2 rounded-xl' }, 'Sign Out')
    );
  }

  const xpProgress = Math.min(100, Math.round(((xpStats.xp % 500) / 500) * 100));

  return el('div', { className: 'min-h-screen pb-24 max-w-lg mx-auto bg-slate-950 text-slate-100' },
    el('header', { className: 'bg-slate-900/90 backdrop-blur border-b border-slate-800 px-4 py-3 sticky top-0 z-10 space-y-2' },
      el('div', { className: 'flex justify-between items-center' },
        el('div', { className: 'flex items-center gap-2.5' },
          el('div', { className: 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-black text-xs px-2.5 py-1 rounded-lg' }, `LV.${xpStats.level}`),
          el('div', null,
            el('div', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
              profile.full_name,
              xpStats.streak > 0 && el('span', { className: 'text-[11px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.2 rounded-md font-bold' }, `🔥 ${xpStats.streak}d`)
            ),
            el('div', { className: 'text-[11px] text-slate-400' }, profile.sites?.name || 'Floater Unit')
          )
        ),
        el('button', { onClick: function () { supabase.auth.signOut(); }, className: 'text-slate-400 hover:text-rose-400 p-1.5' }, el(LogOut, { size: 18 }))
      ),
      el('div', { className: 'w-full bg-slate-800 h-1.5 rounded-full overflow-hidden' },
        el('div', { className: 'bg-gradient-to-r from-cyan-400 to-emerald-400 h-full transition-all duration-500', style: { width: `${xpProgress}%` } })
      )
    ),
    el('main', { className: 'p-4' },
      activeTab === 'clock' ? el(ClockTab, { profile: profile, onPunchComplete: function () { loadXp(profile.id); } })
        : activeTab === 'hours' ? el(HoursTab, { profile: profile })
        : activeTab === 'supervisor' && profile.role === 'supervisor' ? el(SupervisorTab, { profile: profile })
        : profile.role === 'admin' && el(AdminTab, { profile: profile })
    ),
    el('nav', { className: 'fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur border-t border-slate-800 flex justify-around py-2.5 max-w-lg mx-auto' },
      el('button', {
        onClick: function () { setActiveTab('clock'); },
        className: `flex flex-col items-center text-[11px] font-bold px-4 py-1 ${activeTab === 'clock' ? 'text-cyan-400' : 'text-slate-500'}`
      }, el(Clock, { size: 20 }), el('span', { className: 'mt-1' }, 'Clock In/Out')),
      el('button', {
        onClick: function () { setActiveTab('hours'); },
        className: `flex flex-col items-center text-[11px] font-bold px-4 py-1 ${activeTab === 'hours' ? 'text-cyan-400' : 'text-slate-500'}`
      }, el(Calendar, { size: 20 }), el('span', { className: 'mt-1' }, 'Hours')),
      profile.role === 'supervisor' && el('button', {
        onClick: function () { setActiveTab('supervisor'); },
        className: `flex flex-col items-center text-[11px] font-bold px-4 py-1 ${activeTab === 'supervisor' ? 'text-cyan-400' : 'text-slate-500'}`
      }, el(UserCheck, { size: 20 }), el('span', { className: 'mt-1' }, 'Supervisor')),
      profile.role === 'admin' && el('button', {
        onClick: function () { setActiveTab('admin'); },
        className: `flex flex-col items-center text-[11px] font-bold px-4 py-1 ${activeTab === 'admin' ? 'text-cyan-400' : 'text-slate-500'}`
      }, el(Shield, { size: 20 }), el('span', { className: 'mt-1' }, 'Admin'))
    )
  );
}
