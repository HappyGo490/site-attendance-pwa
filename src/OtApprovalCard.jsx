import React from 'react';
import { supabase } from './supabase';
import { Check, X, ClockAlert } from 'lucide-react';

const el = React.createElement;

export default function OtApprovalCard({ logs, approverName, onRefresh }) {
  const pendingOt = logs.filter(function (l) {
    return l.clock_out && Number(l.ot_hours) > 0 && l.ot_status === 'Pending';
  });

  async function decideOt(logId, decision) {
    await supabase.from('attendance_logs').update({ ot_status: decision, approved_by: approverName }).eq('id', logId);
    onRefresh();
  }

  return el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-amber-500/30 space-y-3' },
    el('div', { className: 'flex justify-between items-center' },
      el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
        el(ClockAlert, { size: 16, className: 'text-amber-400' }), ' OT Acknowledgement Queue'
      ),
      el('span', { className: 'bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold px-2 py-0.5 rounded-full' }, `${pendingOt.length} Pending`)
    ),
    pendingOt.length === 0 && el('p', { className: 'text-xs text-slate-500 py-2 text-center' }, 'No pending OT claims to review.'),
    el('div', { className: 'divide-y divide-slate-800' },
      pendingOt.map(function (log) {
        return el('div', { key: log.id, className: 'py-2.5 flex items-center justify-between text-xs gap-2' },
          el('div', { className: 'flex items-center gap-2' },
            el('a', { href: log.out_selfie_url || log.in_selfie_url, target: '_blank', rel: 'noreferrer' },
              el('img', { src: log.out_selfie_url || log.in_selfie_url, alt: 'Out', className: 'w-10 h-10 rounded-xl object-cover border border-slate-700' })
            ),
            el('div', null,
              el('div', { className: 'font-bold text-slate-200' }, log.profiles?.full_name,
                el('span', { className: 'ml-1.5 text-cyan-400 font-mono font-extrabold' }, `+${log.ot_hours}h OT`)
              ),
              el('div', { className: 'text-slate-400 text-[11px]' },
                `${log.sites?.name || ''} • ${new Date(log.clock_in).toLocaleDateString('en-SG')} (Out ${new Date(log.clock_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
              )
            )
          ),
          el('div', { className: 'flex gap-1.5' },
            el('button', {
              onClick: function () { decideOt(log.id, 'Approved'); },
              className: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 p-2 rounded-lg font-bold flex items-center gap-1'
            }, el(Check, { size: 13 }), ' Approve'),
            el('button', {
              onClick: function () { decideOt(log.id, 'Rejected'); },
              className: 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 p-2 rounded-lg font-bold'
            }, el(X, { size: 13 }))
          )
        );
      })
    )
  );
}
