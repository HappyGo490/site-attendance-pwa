import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import SiteManager from './SiteManager';
import AddEmployee from './AddEmployee';
import { Download, Users, ClipboardList } from 'lucide-react';

const el = React.createElement;

export default function AdminTab() {
  const [logs, setLogs] = useState([]);
  const [sites, setSites] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [filterDate, setFilterDate] = useState('');
  const [filterSite, setFilterSite] = useState('');

  useEffect(function () { loadAll(); }, []);

  async function loadAll() {
    const { data: l } = await supabase.from('attendance_logs').select('*, profiles(full_name), sites(name)').order('clock_in', { ascending: false }).limit(200);
    const { data: s } = await supabase.from('sites').select('*');
    const { data: p } = await supabase.from('profiles').select('*').order('full_name');
    if (l) setLogs(l);
    if (s) setSites(s);
    if (p) setEmployees(p);
  }

  async function updateEmp(id, field, value) {
    await supabase.from('profiles').update({ [field]: value }).eq('id', id);
    loadAll();
  }

  const filteredLogs = logs.filter(function (l) {
    const matchDate = !filterDate || l.clock_in.slice(0, 10) === filterDate;
    const matchSite = !filterSite || l.site_id === filterSite;
    return matchDate && matchSite;
  });

  function exportCsv() {
    const headers = ['Employee,Site,Date,Clock In,Clock Out,Status,Regular Hrs,OT Hrs'];
    const rows = filteredLogs.map(function (r) {
      return [
        r.profiles?.full_name,
        r.sites?.name,
        new Date(r.clock_in).toLocaleDateString(),
        new Date(r.clock_in).toLocaleTimeString(),
        r.clock_out ? new Date(r.clock_out).toLocaleTimeString() : 'Active',
        r.status,
        r.regular_hours,
        r.ot_hours
      ].join(',');
    });
    const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${filterDate || 'all'}.csv`;
    a.click();
  }

  return el('div', { className: 'space-y-5' },
    el('div', { className: 'grid grid-cols-3 gap-2.5' },
      el('div', { className: 'bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200/80 text-center' },
        el('div', { className: 'text-xl font-extrabold text-slate-900' }, employees.length),
        el('div', { className: 'text-[11px] font-medium text-slate-500' }, 'Staff')
      ),
      el('div', { className: 'bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200/80 text-center' },
        el('div', { className: 'text-xl font-extrabold text-blue-600' }, sites.length),
        el('div', { className: 'text-[11px] font-medium text-slate-500' }, 'Active Sites')
      ),
      el('div', { className: 'bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200/80 text-center' },
        el('div', { className: 'text-xl font-extrabold text-emerald-600' }, logs.filter(l => !l.clock_out).length),
        el('div', { className: 'text-[11px] font-medium text-slate-500' }, 'On Site Now')
      )
    ),
    el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-3' },
      el('div', { className: 'flex justify-between items-center' },
        el('h2', { className: 'font-bold text-sm text-slate-900 flex items-center gap-1.5' },
          el(ClipboardList, { size: 16, className: 'text-blue-600' }), ' Attendance Logs'
        ),
        el('button', {
          onClick: exportCsv,
          className: 'bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1.5'
        }, el(Download, { size: 13 }), ' Export CSV')
      ),
      el('div', { className: 'grid grid-cols-2 gap-2 text-xs' },
        el('input', {
          type: 'date',
          value: filterDate,
          onChange: function (e) { setFilterDate(e.target.value); },
          className: 'bg-slate-50 border border-slate-200 rounded-lg p-2'
        }),
        el('select', {
          value: filterSite,
          onChange: function (e) { setFilterSite(e.target.value); },
          className: 'bg-slate-50 border border-slate-200 rounded-lg p-2'
        },
          el('option', { value: '' }, 'All Sites'),
          sites.map(function (s) { return el('option', { key: s.id, value: s.id }, s.name); })
        )
      ),
      el('div', { className: 'divide-y divide-slate-100 max-h-72 overflow-y-auto' },
        filteredLogs.length === 0 && el('p', { className: 'text-xs text-slate-400 py-4 text-center' }, 'No matching records.'),
        filteredLogs.map(function (log) {
          return el('div', { key: log.id, className: 'py-2.5 flex items-center justify-between text-xs' },
            el('div', { className: 'flex items-center gap-2' },
              el('a', { href: log.in_selfie_url, target: '_blank', rel: 'noreferrer' },
                el('img', { src: log.in_selfie_url, alt: 'In', className: 'w-10 h-10 rounded-xl object-cover border' })
              ),
              el('div', null,
                el('div', { className: 'font-bold text-slate-800' }, log.profiles?.full_name, ' ',
                  el('span', { className: `ml-1 px-1.5 py-0.5 rounded text-[10px] ${log.status === 'Late' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}` }, log.status)
                ),
                el('div', { className: 'text-slate-500' }, `${log.sites?.name || ''} • ${new Date(log.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${log.clock_out ? new Date(log.clock_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'In'}`)
              )
            ),
            el('div', { className: 'text-right font-mono' },
              el('div', { className: 'font-semibold' }, `${log.regular_hours}h`),
              el('div', { className: 'text-blue-600 font-bold' }, `+${log.ot_hours}h OT`)
            )
          );
        })
      )
    ),
    el(AddEmployee, { sites: sites, onCreated: loadAll }),
    el(SiteManager, { sites: sites, onRefresh: loadAll }),
    el('div', { className: 'bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 space-y-3' },
      el('h2', { className: 'font-bold text-sm text-slate-900 flex items-center gap-1.5' },
        el(Users, { size: 16, className: 'text-blue-600' }), ' Employee Schedules & Sites'
      ),
      employees.map(function (emp) {
        return el('div', { key: emp.id, className: 'p-3 bg-slate-50 rounded-xl border border-slate-200/60 space-y-2 text-xs' },
          el('div', { className: 'flex justify-between items-center' },
            el('span', { className: 'font-bold text-slate-800' }, emp.full_name),
            el('span', { className: 'text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-600' }, emp.role)
          ),
          el('div', { className: 'grid grid-cols-2 gap-2' },
            el('select', {
              value: emp.assigned_site_id || '',
              onChange: function (e) { updateEmp(emp.id, 'assigned_site_id', e.target.value); },
              className: 'bg-white border border-slate-200 rounded-lg p-2 font-medium col-span-2'
            },
              el('option', { value: '' }, 'Assign Site...'),
              sites.map(function (s) { return el('option', { key: s.id, value: s.id }, s.name); })
            ),
            el('div', { className: 'flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5' },
              el('span', { className: 'text-slate-500' }, 'Start:'),
              el('input', { type: 'time', value: emp.shift_start, onChange: function (e) { updateEmp(emp.id, 'shift_start', e.target.value); }, className: 'font-semibold' })
            ),
            el('div', { className: 'flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5' },
              el('span', { className: 'text-slate-500' }, 'End:'),
              el('input', { type: 'time', value: emp.shift_end, onChange: function (e) { updateEmp(emp.id, 'shift_end', e.target.value); }, className: 'font-semibold' })
            ),
            el('div', { className: 'flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5' },
              el('span', { className: 'text-slate-500' }, 'Break (m):'),
              el('input', { type: 'number', value: emp.break_minutes, onChange: function (e) { updateEmp(emp.id, 'break_minutes', parseInt(e.target.value)); }, className: 'w-12 text-right font-bold focus:outline-none' })
            ),
            el('div', { className: 'flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5' },
              el('span', { className: 'text-slate-500' }, 'Grace (m):'),
              el('input', { type: 'number', value: emp.grace_minutes, onChange: function (e) { updateEmp(emp.id, 'grace_minutes', parseInt(e.target.value)); }, className: 'w-12 text-right font-bold focus:outline-none' })
            )
          )
        );
      })
    )
  );
}
