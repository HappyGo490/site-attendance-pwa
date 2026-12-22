import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import OtApprovalCard from './OtApprovalCard';
import PrivateImg from './PrivateImg';
import { ClipboardList } from 'lucide-react';

const el = React.createElement;

export default function SupervisorTab({ profile }) {
  const [logs, setLogs] = useState([]);

  useEffect(function () { loadLogs(); }, []);

  async function loadLogs() {
    const { data: team } = await supabase.from('profiles').select('id').eq('supervisor_id', profile.id);
    const teamIds = (team || []).map(function (t) { return t.id; });
    if (teamIds.length === 0) { setLogs([]); return; }

    const { data } = await supabase.from('attendance_logs')
      .select('*, profiles(full_name), sites(name)')
      .in('user_id', teamIds)
      .order('clock_in', { ascending: false }).limit(100);
    if (data) setLogs(data);
  }

  return el('div', { className: 'space-y-5' },
    el(OtApprovalCard, { logs: logs, approverName: profile.full_name, onRefresh: loadLogs }),
    el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3' },
      el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
        el(ClipboardList, { size: 16, className: 'text-cyan-400' }), ' My Team Attendance'
      ),
      logs.length === 0 && el('p', { className: 'text-xs text-slate-500 py-4 text-center' }, 'No team members assigned to you yet.'),
      el('div', { className: 'divide-y divide-slate-800 max-h-96 overflow-y-auto text-xs' },
        logs.map(function (log) {
          return el('div', { key: log.id, className: 'py-2.5 flex justify-between items-center' },
            el('div', { className: 'flex items-center gap-2' },
              el(PrivateImg, { pathOrUrl: log.in_selfie_url, alt: 'In', clickable: true, className: 'w-9 h-9 rounded-xl object-cover border border-slate-700' }),
              el('div', null,
                el('div', { className: 'font-bold text-slate-200' }, log.profiles?.full_name),
                el('div', { className: 'text-slate-400 text-[11px]' }, `${log.sites?.name || ''} • ${new Date(log.clock_in).toLocaleDateString('en-SG')} ${new Date(log.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
              )
            ),
            el('div', { className: 'text-right font-mono' },
              el('div', { className: 'text-slate-200' }, `${log.regular_hours}h`),
              log.ot_hours > 0 && el('div', { className: `text-[11px] font-bold ${log.ot_status === 'Approved' ? 'text-emerald-400' : log.ot_status === 'Rejected' ? 'text-rose-400' : 'text-amber-400'}` },
                `+${log.ot_hours}h (${log.ot_status})`
              )
            )
          );
        })
      )
    )
  );
}
