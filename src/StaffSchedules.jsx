import React, { useState } from 'react';
import { supabase } from './supabase';
import { Users, Search, ShieldCheck } from 'lucide-react';

const el = React.createElement;

export default function StaffSchedules({ employees, sites, onRefresh }) {
  const [staffSearch, setStaffSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');

  async function updateEmp(id, field, value) {
    await supabase.from('profiles').update({ [field]: value === '' ? null : value }).eq('id', id);
    onRefresh();
  }

  function handleRoleChange(emp, newRole) {
    if (emp.role === 'admin') return;
    if (!confirm(`Change ${emp.full_name}'s role to ${newRole.toUpperCase()}?`)) return;
    updateEmp(emp.id, 'role', newRole);
  }

  const supervisors = employees.filter(function (e) { return e.is_active && (e.role === 'supervisor' || e.role === 'admin'); });
  const filtered = employees.filter(function (e) {
    const matchName = e.full_name.toLowerCase().includes(staffSearch.toLowerCase());
    if (siteFilter === 'inactive') return matchName && !e.is_active;
    if (!e.is_active) return false;
    const matchSite = !siteFilter || (siteFilter === 'floater' ? !e.assigned_site_id : e.assigned_site_id === siteFilter);
    return matchName && matchSite;
  });

  return el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3' },
    el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
      el(Users, { size: 16, className: 'text-cyan-400' }), ` Staff Schedules & Roles (${filtered.length})`
    ),
    el('div', { className: 'grid grid-cols-2 gap-2 text-xs' },
      el('div', { className: 'relative' },
        el(Search, { size: 13, className: 'absolute left-2.5 top-2.5 text-slate-500' }),
        el('input', {
          placeholder: 'Search name...', value: staffSearch, onChange: function (e) { setStaffSearch(e.target.value); },
          className: 'w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg pl-7 pr-2 py-1.5'
        })
      ),
      el('select', {
        value: siteFilter, onChange: function (e) { setSiteFilter(e.target.value); },
        className: 'bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-1.5 font-medium'
      },
        el('option', { value: '' }, 'Filter: Active Staff'),
        el('option', { value: 'floater' }, 'Any Site (Floater)'),
        sites.map(function (s) { return el('option', { key: s.id, value: s.id }, s.name); }),
        el('option', { value: 'inactive' }, 'Deactivated Staff')
      )
    ),
    filtered.length === 0 && el('p', { className: 'text-xs text-slate-500 py-3 text-center' }, 'No staff match this filter.'),
    filtered.map(function (emp) {
      const isAdmin = emp.role === 'admin';
      return el('div', { key: emp.id, className: 'p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs' },
        el('div', { className: 'flex justify-between items-center gap-2' },
          el('span', { className: 'font-bold text-slate-200' }, emp.full_name),
          isAdmin
            ? el('span', { className: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1' },
                el(ShieldCheck, { size: 12 }), ' ADMIN (LOCKED)'
              )
            : el('div', { className: 'flex items-center gap-1.5' },
                el('select', {
                  value: emp.role, onChange: function (e) { handleRoleChange(emp, e.target.value); },
                  className: 'bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold uppercase'
                },
                  el('option', { value: 'employee' }, 'Employee'),
                  el('option', { value: 'supervisor' }, 'Supervisor')
                ),
                el('button', {
                  onClick: function () { updateEmp(emp.id, 'is_active', !emp.is_active); },
                  className: `px-2 py-1 rounded-lg text-[10px] font-bold border ${emp.is_active ? 'border-rose-500/40 text-rose-300 bg-rose-500/10' : 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'}`
                }, emp.is_active ? 'Deactivate' : 'Restore')
              )
        ),
        el('div', { className: 'grid grid-cols-2 gap-2' },
          el('select', {
            value: emp.assigned_site_id || '', onChange: function (e) { updateEmp(emp.id, 'assigned_site_id', e.target.value); },
            className: 'bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2 font-medium'
          },
            el('option', { value: '' }, 'Any Site (Floater)'),
            sites.map(function (s) { return el('option', { key: s.id, value: s.id }, s.name); })
          ),
          el('select', {
            value: emp.supervisor_id || '', onChange: function (e) { updateEmp(emp.id, 'supervisor_id', e.target.value); },
            className: 'bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2 font-medium'
          },
            el('option', { value: '' }, 'OT Approver: Admin Only'),
            supervisors.filter(function (s) { return s.id !== emp.id; }).map(function (sup) {
              return el('option', { key: sup.id, value: sup.id }, `Approver: ${sup.full_name}`);
            })
          ),
          el('div', { className: 'flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5' },
            el('span', { className: 'text-slate-400' }, 'Start:'),
            el('input', { type: 'time', value: emp.shift_start, onChange: function (e) { updateEmp(emp.id, 'shift_start', e.target.value); }, className: 'font-semibold bg-transparent text-white' })
          ),
          el('div', { className: 'flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5' },
            el('span', { className: 'text-slate-400' }, 'End:'),
            el('input', { type: 'time', value: emp.shift_end, onChange: function (e) { updateEmp(emp.id, 'shift_end', e.target.value); }, className: 'font-semibold bg-transparent text-white' })
          ),
          el('div', { className: 'flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5' },
            el('span', { className: 'text-slate-400' }, 'Break (m):'),
            el('input', { type: 'number', value: emp.break_minutes, onChange: function (e) { updateEmp(emp.id, 'break_minutes', parseInt(e.target.value)); }, className: 'w-12 text-right font-bold bg-transparent text-white focus:outline-none' })
          ),
          el('div', { className: 'flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5' },
            el('span', { className: 'text-slate-400' }, 'Grace (m):'),
            el('input', { type: 'number', value: emp.grace_minutes, onChange: function (e) { updateEmp(emp.id, 'grace_minutes', parseInt(e.target.value)); }, className: 'w-12 text-right font-bold bg-transparent text-white focus:outline-none' })
          )
        )
      );
    })
  );
}
