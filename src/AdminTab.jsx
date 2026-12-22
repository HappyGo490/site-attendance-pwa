import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import SiteManager from './SiteManager';
import AddEmployee from './AddEmployee';
import StaffSchedules from './StaffSchedules';
import OtApprovalCard from './OtApprovalCard';
import AttendanceLogCard from './AttendanceLogCard';

const el = React.createElement;

export default function AdminTab({ profile }) {
  const [logs, setLogs] = useState([]);
  const [sites, setSites] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [filterMonth, setFilterMonth] = useState(new Date().toISOString().slice(0, 7));
  const [filterSite, setFilterSite] = useState('');

  useEffect(function () { loadAll(); }, []);

  async function loadAll() {
    const { data: l } = await supabase.from('attendance_logs').select('*, profiles(full_name, shift_end, break_minutes), sites(name)').order('clock_in', { ascending: false }).limit(800);
    const { data: s } = await supabase.from('sites').select('*');
    const { data: p } = await supabase.from('profiles').select('*').order('full_name');
    if (l) setLogs(l);
    if (s) setSites(s);
    if (p) setEmployees(p);
  }

  const filteredLogs = logs.filter(function (l) {
    return (!filterMonth || l.clock_in.slice(0, 7) === filterMonth) && (!filterSite || l.site_id === filterSite);
  });

  return el('div', { className: 'space-y-5' },
    el('div', { className: 'grid grid-cols-3 gap-2.5' },
      el('div', { className: 'bg-slate-900 p-3.5 rounded-2xl border border-slate-800 text-center' },
        el('div', { className: 'text-xl font-extrabold text-white' }, employees.length),
        el('div', { className: 'text-[11px] font-medium text-slate-400' }, 'Staff')
      ),
      el('div', { className: 'bg-slate-900 p-3.5 rounded-2xl border border-slate-800 text-center' },
        el('div', { className: 'text-xl font-extrabold text-cyan-400' }, sites.length),
        el('div', { className: 'text-[11px] font-medium text-slate-400' }, 'Active Sites')
      ),
      el('div', { className: 'bg-slate-900 p-3.5 rounded-2xl border border-slate-800 text-center' },
        el('div', { className: 'text-xl font-extrabold text-emerald-400' }, logs.filter(l => !l.clock_out).length),
        el('div', { className: 'text-[11px] font-medium text-slate-400' }, 'On Site Now')
      )
    ),
    el(OtApprovalCard, { logs: logs, approverName: profile?.full_name || 'Admin', onRefresh: loadAll }),
    el(AttendanceLogCard, {
      logs: filteredLogs,
      sites: sites,
      filterMonth: filterMonth,
      setFilterMonth: setFilterMonth,
      filterSite: filterSite,
      setFilterSite: setFilterSite,
      onRefresh: loadAll
    }),
    el(AddEmployee, { sites: sites, onCreated: loadAll }),
    el(SiteManager, { sites: sites, onRefresh: loadAll }),
    el(StaffSchedules, { employees: employees, sites: sites, onRefresh: loadAll })
  );
}
