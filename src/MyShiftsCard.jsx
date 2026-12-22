import React from 'react';
import { History } from 'lucide-react';

const el = React.createElement;

export default function MyShiftsCard({ logs }) {
  const fmt = function (iso) {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-2' },
    el('h3', { className: 'font-bold text-xs text-slate-300 flex items-center gap-1.5' },
      el(History, { size: 14, className: 'text-cyan-400' }), ' My Recent Shifts'
    ),
    el('div', { className: 'divide-y divide-slate-800 text-xs' },
      logs.map(function (log) {
        return el('div', { key: log.id, className: 'py-2.5 flex justify-between items-center' },
          el('div', null,
            el('div', { className: 'font-bold text-slate-200' }, new Date(log.clock_in).toLocaleDateString('en-SG'), ' • ', log.status),
            el('div', { className: 'text-slate-500 text-[11px]' }, `${fmt(log.clock_in)} – ${log.clock_out ? fmt(log.clock_out) : 'Active'}`)
          ),
          el('div', { className: 'text-right font-mono' },
            el('span', { className: 'font-bold text-slate-200' }, `${log.regular_hours}h`),
            log.ot_hours > 0 && el('span', {
              className: `ml-1.5 font-bold ${log.ot_status === 'Approved' ? 'text-emerald-400' : log.ot_status === 'Rejected' ? 'text-rose-400 line-through' : 'text-amber-400'}`
            }, `+${log.ot_hours}h (${log.ot_status})`)
          )
        );
      })
    )
  );
}
