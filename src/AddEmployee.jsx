import React, { useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { UserPlus } from 'lucide-react';

const el = React.createElement;

const tempAuth = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

export default function AddEmployee({ sites, onCreated }) {
  const [form, setForm] = useState({ full_name: '', username: '', password: '', role: 'employee', site_id: '' });
  const [saving, setSaving] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    const clean = form.username.trim().toLowerCase().replace(/\s+/g, '');
    const authEmail = clean.includes('@') ? clean : `${clean}@sitecheck.local`;

    const { data, error } = await tempAuth.auth.signUp({
      email: authEmail,
      password: form.password,
      options: { data: { full_name: form.full_name } }
    });

    if (error) {
      alert(error.message);
      setSaving(false);
      return;
    }

    if (data?.user) {
      // Use logged-in Admin session to set site & supervisor role safely
      await supabase.from('profiles').update({
        assigned_site_id: form.site_id || null,
        role: form.role === 'supervisor' ? 'supervisor' : 'employee'
      }).eq('id', data.user.id);
    }

    setForm({ full_name: '', username: '', password: '', role: 'employee', site_id: '' });
    setSaving(false);
    onCreated();
  }

  return el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3' },
    el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
      el(UserPlus, { size: 16, className: 'text-cyan-400' }), ' Add New Staff Account'
    ),
    el('form', { onSubmit: handleCreate, className: 'grid grid-cols-2 gap-2 text-xs bg-slate-950 p-3 rounded-xl border border-slate-800' },
      el('input', {
        placeholder: 'Full Name (e.g. Ahmad Bin Ali)', required: true, value: form.full_name,
        onChange: function (e) { setForm({ ...form, full_name: e.target.value }); },
        className: 'bg-slate-900 border border-slate-800 text-white rounded-lg p-2 col-span-2 font-medium'
      }),
      el('input', {
        type: 'text', placeholder: 'Username (e.g. ahmad01)', autoCapitalize: 'none', required: true, value: form.username,
        onChange: function (e) { setForm({ ...form, username: e.target.value }); },
        className: 'bg-slate-900 border border-slate-800 text-white rounded-lg p-2'
      }),
      el('input', {
        type: 'text', placeholder: 'Password (min 6 chars)', required: true, minLength: 6, value: form.password,
        onChange: function (e) { setForm({ ...form, password: e.target.value }); },
        className: 'bg-slate-900 border border-slate-800 text-white rounded-lg p-2'
      }),
      el('select', {
        value: form.site_id, onChange: function (e) { setForm({ ...form, site_id: e.target.value }); },
        className: 'bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2'
      },
        el('option', { value: '' }, 'Any Site (Floater)'),
        sites.map(function (s) { return el('option', { key: s.id, value: s.id }, s.name); })
      ),
      el('select', {
        value: form.role, onChange: function (e) { setForm({ ...form, role: e.target.value }); },
        className: 'bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2'
      },
        el('option', { value: 'employee' }, 'Role: Employee'),
        el('option', { value: 'supervisor' }, 'Role: Supervisor')
      ),
      el('button', {
        type: 'submit', disabled: saving,
        className: 'col-span-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg py-2 font-bold'
      }, saving ? 'Creating Account...' : '+ Create Staff Account')
    )
  );
}
