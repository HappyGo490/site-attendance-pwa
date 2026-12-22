import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import ClockTab from './ClockTab';
import HoursTab from './HoursTab';
import AdminTab from './AdminTab';
import SupervisorTab from './SupervisorTab';
import { Clock, Calendar, Shield, UserCheck, LogOut } from 'lucide-react';

const el = React.createElement;

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [activeTab, setActiveTab] = useState('clock');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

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
    else if (!data) setProfileError('Profile not found. Please contact Admin.');
    else setProfile(data);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    const clean = loginId.trim().toLowerCase();
    const authEmail = clean.includes('@') ? clean : `${clean}@sitecheck.local`;
    const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password });
    if (error) setAuthError('Invalid username/email or password.');
  }

  if (!session) {
    return el('div', { className: 'min-h-screen flex items-center justify-center p-4 bg-slate-900' },
      el('form', { onSubmit: handleLogin, className: 'bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl space-y-4' },
        el('h1', { className: 'text-xl font-bold text-slate-900 text-center' }, 'SiteCheck Attendance'),
        el('p', { className: 'text-xs text-slate-500 text-center' }, 'Sign in with your Username or Email'),
        authError && el('div', { className: 'text-xs bg-rose-50 text-rose-600 p-2.5 rounded-lg' }, authError),
        el('input', {
          type: 'text', placeholder: 'Username or Email', autoCapitalize: 'none', autoCorrect: 'off',
          required: true, value: loginId, onChange: function (e) { setLoginId(e.target.value); },
          className: 'w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm'
        }),
        el('input', {
          type: 'password', placeholder: 'Password', required: true, value: password,
          onChange: function (e) { setPassword(e.target.value); },
          className: 'w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm'
        }),
        el('button', { type: 'submit', className: 'w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl font-semibold text-sm shadow' }, 'Sign In')
      )
    );
  }

  if (!profile) {
    return el('div', { className: 'min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4' },
      el('div', { className: 'text-sm text-slate-600' }, profileError || 'Loading profile...'),
      el('button', { onClick: function () { supabase.auth.signOut(); }, className: 'bg-slate-900 text-white text-xs px-4 py-2 rounded-lg' }, 'Sign Out')
    );
  }

  return el('div', { className: 'min-h-screen pb-24 max-w-lg mx-auto bg-slate-100' },
    el('header', { className: 'bg-slate-900 text-white px-4 py-3.5 flex justify-between items-center sticky top-0 z-10 shadow' },
      el('div', null,
        el('div', { className: 'font-bold text-sm' }, profile.full_name),
        el('div', { className: 'text-xs text-slate-400' }, profile.sites?.name || 'Any Active Site (Floater)')
      ),
      el('button', { onClick: function () { supabase.auth.signOut(); }, className: 'text-slate-300 hover:text-white p-1.5' },
        el(LogOut, { size: 18 })
      )
    ),
    el('main', { className: 'p-4' },
      activeTab === 'clock' ? el(ClockTab, { profile: profile })
        : activeTab === 'hours' ? el(HoursTab, { profile: profile })
        : activeTab === 'supervisor' && profile.role === 'supervisor' ? el(SupervisorTab, { profile: profile })
        : profile.role === 'admin' && el(AdminTab, { profile: profile })
    ),
    el('nav', { className: 'fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around py-2 max-w-lg mx-auto shadow-lg' },
      el('button', {
        onClick: function () { setActiveTab('clock'); },
        className: `flex flex-col items-center text-xs font-semibold px-4 py-1 ${activeTab === 'clock' ? 'text-blue-600' : 'text-slate-400'}`
      }, el(Clock, { size: 20 }), el('span', { className: 'mt-1' }, 'Clock In/Out')),
      el('button', {
        onClick: function () { setActiveTab('hours'); },
        className: `flex flex-col items-center text-xs font-semibold px-4 py-1 ${activeTab === 'hours' ? 'text-blue-600' : 'text-slate-400'}`
      }, el(Calendar, { size: 20 }), el('span', { className: 'mt-1' }, 'Hours')),
      profile.role === 'supervisor' && el('button', {
        onClick: function () { setActiveTab('supervisor'); },
        className: `flex flex-col items-center text-xs font-semibold px-4 py-1 ${activeTab === 'supervisor' ? 'text-blue-600' : 'text-slate-400'}`
      }, el(UserCheck, { size: 20 }), el('span', { className: 'mt-1' }, 'Supervisor')),
      profile.role === 'admin' && el('button', {
        onClick: function () { setActiveTab('admin'); },
        className: `flex flex-col items-center text-xs font-semibold px-4 py-1 ${activeTab === 'admin' ? 'text-blue-600' : 'text-slate-400'}`
      }, el(Shield, { size: 20 }), el('span', { className: 'mt-1' }, 'Admin'))
    )
  );
}
