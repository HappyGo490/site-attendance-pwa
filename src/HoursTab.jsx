import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { Calendar, Clock } from 'lucide-react';

const el = React.createElement;

export default function HoursTab({ profile }) {
  const isAdmin = profile.role === 'admin';
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [staffList, setStaffList] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(profile.id);
  const [logs, setLogs] = useState([]);

  useEffect(function () {
    if (isAdmin) {
      supabase.from('profiles').select('id, full_name, shift_start, shift_end').order('full_name')
        .then(function ({ data }) { if (data) setStaffList(data); });
    }
  }, []);

  useEffect(function () { loadMonthLogs(); }, [month, selectedUserId]);

  async function loadMonthLogs() {
    const start = `${month}-01T00:00:00`;
    const nextMonth = new Date(`${month}-01T00:00:00`);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const { data } = await supabase.from('attendance_logs')
      .select('*, sites(name)')
      .eq('user_id', selectedUserId)
      .gte('clock_in', start)
      .lt('clock_in', nextMonth.toISOString())
      .order('clock_in', { ascending: false });
    if (data) setLogs(data);
  }

  const targetEmp = isAdmin ? (staffList.find(function (s) { return s.id === selectedUserId; }) || profile) : profile;
  const totalReg = logs.reduce(function (sum, l) { return sum + Number(l.regular_hours || 0); }, 0);
  const approvedOt = logs.reduce(function (sum, l) { return sum + (l.ot_status === 'Approved' ? Number(l.ot_hours || 0) : 0); }, 0);
  const pendingOt = logs.reduce(function (sum, l) { return sum + (l.ot_status === 'Pending' ? Number(l.ot_hours || 0) : 0); }, 0);

  return el('div', { className: 'space-y-4' },
    el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3' },
      el('div', { className: 'flex justify-between items-center' },
        el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
          el(Calendar, { size: 16, className: 'text-cyan-400' }), ' Monthly Hours Summary'
        ),
        el('span', { className: 'text-[11px] font-semibold text-slate-400' },
          `Shift: ${(targetEmp.shift_start || '09:00').slice(0, 5)} – ${(targetEmp.shift_end || '18:00').slice(0, 5)}`
        )
      ),
      el('div', { className: `grid ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'} gap-2 text-xs` },
        el('input', {
          type: 'month', value: month, onChange: function (e) { setMonth(e.target.value); },
          className: 'bg-slate-950 border border-slate-800 text-slate-200 rounded-xl p-2 font-medium'
        }),
        isAdmin && el('select', {
          value: selectedUserId, onChange: function (e) { setSelectedUserId(e.target.value); },
          className: 'bg-slate-950 border border-slate-800 text-slate-200 rounded-xl p-2 font-semibold'
        }, staffList.map(function (s) { return el('option', { key: s.id, value: s.id }, s.full_name); }))
      ),
      el('div', { className: 'grid grid-cols-3 gap-2 pt-1' },
        el('div', { className: 'bg-slate-950 p-3 rounded-xl text-center border border-slate-800' },
          el('div', { className: 'text-lg font-extrabold text-white font-mono' }, `${totalReg.toFixed(1)}h`),
          el('div', { className: 'text-[10px] font-semibold text-slate-400' }, 'Regular Worked')
        ),
        el('div', { className: 'bg-emerald-500/10 p-3 rounded-xl text-center border border-emerald-500/30' },
          el('div', { className: 'text-lg font-extrabold text-emerald-400 font-mono' }, `+${approvedOt.toFixed(1)}h`),
          el('div', { className: 'text-[10px] font-semibold text-emerald-300' }, 'Approved OT')
        ),
        el('div', { className: 'bg-amber-500/10 p-3 rounded-xl text-center border border-amber-500/30' },
          el('div', { className: 'text-lg font-extrabold text-amber-400 font-mono' }, `+${pendingOt.toFixed(1)}h`),
          el('div', { className: 'text-[10px] font-semibold text-amber-300' }, 'Pending OT')
        )
      )
    ),
    el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-2' },
      el('h3', { className: 'font-bold text-xs text-slate-300 flex items-center gap-1.5' },
        el(Clock, { size: 14, className: 'text-cyan-400' }), ` Daily Breakdown (${logs.length} days)`
      ),
      logs.length === 0 && el('p', { className: 'text-xs text-slate-500 py-4 text-center' }, 'No records for this month.'),
      el('div', { className: 'divide-y divide-slate-800 text-xs' },
        logs.map(function (log) {
          return el('div', { key: log.id, className: 'py-2.5 flex justify-between items-center' },
            el('div', null,
              el('div', { className: 'font-bold text-slate-200' },
                new Date(log.clock_in).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' }),
                el('span', { className: `ml-1.5 px-1.5 py-0.5 rounded text-[10px] ${log.status === 'Late' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}` }, log.status)
              ),
              el('div', { className: 'text-slate-400 text-[11px]' },
                `${log.sites?.name || ''} • ${new Date(log.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${log.clock_out ? new Date(log.clock_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Active'}`
              )
            ),
            el('div', { className: 'text-right font-mono' },
              el('div', { className: 'font-semibold text-slate-200' }, `${log.regular_hours}h`),
              Number(log.ot_hours) > 0 && el('div', { className: `text-[11px] font-bold ${log.ot_status === 'Approved' ? 'text-emerald-400' : log.ot_status === 'Rejected' ? 'text-rose-400 line-through' : 'text-amber-400'}` },
                `+${log.ot_hours}h (${log.ot_status})`
              )
            )
          );
        })
      )
    )
  );
}
