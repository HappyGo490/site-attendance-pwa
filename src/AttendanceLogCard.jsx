import React from 'react';
import { supabase } from './supabase';
import PrivateImg from './PrivateImg';
import { Download, ClipboardList, CheckCircle2, Trash2 } from 'lucide-react';

const el = React.createElement;

function csvCell(val) {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

export default function AttendanceLogCard({ logs, sites, filterMonth, setFilterMonth, filterSite, setFilterSite, onRefresh }) {
  async function forceClockOut(log) {
    if (!confirm(`Close open shift for ${log.profiles?.full_name}?`)) return;
    const inDate = new Date(log.clock_in);
    const [eh, em] = (log.profiles?.shift_end || '18:00:00').split(':').map(Number);
    const outDate = new Date(inDate);
    outDate.setHours(eh, em, 0, 0);
    if (outDate <= inDate) outDate.setTime(inDate.getTime() + 8 * 3600000);

    await supabase.from('attendance_logs').update({
      clock_out: outDate.toISOString(),
      ot_status: 'None'
    }).eq('id', log.id);
    onRefresh();
  }

  async function deleteLog(log) {
    if (!confirm(`Delete attendance log for ${log.profiles?.full_name}?`)) return;
    await supabase.from('attendance_logs').delete().eq('id', log.id);
    onRefresh();
  }

  function downloadCsv(rows, filename) {
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  function exportDailyCsv() {
    const rows = ['Employee,Site,Date,Clock In,Clock Out,Status,Regular Hrs,OT Hrs,OT Status,Approved By'].concat(
      logs.map(function (r) {
        return [
          csvCell(r.profiles?.full_name),
          csvCell(r.sites?.name),
          csvCell(new Date(r.clock_in).toLocaleDateString('en-SG')),
          csvCell(new Date(r.clock_in).toLocaleTimeString('en-SG')),
          csvCell(r.clock_out ? new Date(r.clock_out).toLocaleTimeString('en-SG') : 'Active'),
          csvCell(r.status),
          r.regular_hours,
          r.ot_hours,
          csvCell(r.ot_status || 'None'),
          csvCell(r.approved_by || '')
        ].join(',');
      })
    );
    downloadCsv(rows, `daily_logs_${filterMonth || 'all'}.csv`);
  }

  function exportPayrollSummaryCsv() {
    const map = {};
    logs.forEach(function (r) {
      const name = r.profiles?.full_name || 'Unknown';
      if (!map[name]) map[name] = { days: 0, lates: 0, reg: 0, approvedOt: 0, unapprovedOt: 0 };
      map[name].days += 1;
      if (r.status === 'Late') map[name].lates += 1;
      map[name].reg += Number(r.regular_hours || 0);
      if (r.ot_status === 'Approved') map[name].approvedOt += Number(r.ot_hours || 0);
      else map[name].unapprovedOt += Number(r.ot_hours || 0);
    });
    const rows = ['Employee,Days Worked,Late Count,Regular Hrs,Approved OT Hrs,Pending/Rejected OT Hrs'].concat(
      Object.keys(map).map(function (n) {
        return [csvCell(n), map[n].days, map[n].lates, map[n].reg.toFixed(2), map[n].approvedOt.toFixed(2), map[n].unapprovedOt.toFixed(2)].join(',');
      })
    );
    downloadCsv(rows, `payroll_summary_${filterMonth || 'all'}.csv`);
  }

  return el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3' },
    el('div', { className: 'flex justify-between items-center gap-2 flex-wrap' },
      el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
        el(ClipboardList, { size: 16, className: 'text-cyan-400' }), ' Attendance Logs'
      ),
      el('div', { className: 'flex gap-1.5' },
        el('button', { onClick: exportDailyCsv, className: 'bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-xl flex items-center gap-1 border border-slate-700' }, el(Download, { size: 12 }), ' Daily CSV'),
        el('button', { onClick: exportPayrollSummaryCsv, className: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1' }, el(Download, { size: 12 }), ' Payroll CSV')
      )
    ),
    el('div', { className: 'grid grid-cols-2 gap-2 text-xs' },
      el('input', { type: 'month', value: filterMonth, onChange: function (e) { setFilterMonth(e.target.value); }, className: 'bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-2' }),
      el('select', { value: filterSite, onChange: function (e) { setFilterSite(e.target.value); }, className: 'bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-2' },
        el('option', { value: '' }, 'All Sites'),
        sites.map(function (s) { return el('option', { key: s.id, value: s.id }, s.name); })
      )
    ),
    el('div', { className: 'divide-y divide-slate-800 max-h-80 overflow-y-auto' },
      logs.length === 0 && el('p', { className: 'text-xs text-slate-500 py-4 text-center' }, 'No matching records.'),
      logs.map(function (log) {
        return el('div', { key: log.id, className: 'py-2.5 flex items-center justify-between text-xs gap-2' },
          el('div', { className: 'flex items-center gap-2' },
            el(PrivateImg, { pathOrUrl: log.in_selfie_url, alt: 'In', clickable: true, className: 'w-10 h-10 rounded-xl object-cover border border-slate-700' }),
            el('div', null,
              el('div', { className: 'font-bold text-slate-200' }, log.profiles?.full_name, ' ',
                el('span', { className: `ml-1 px-1.5 py-0.5 rounded text-[10px] ${log.status === 'Late' ? 'bg-amber-500/20 text-amber-300' : log.status === 'Off-Shift' ? 'bg-purple-500/20 text-purple-300' : 'bg-emerald-500/20 text-emerald-300'}` }, log.status)
              ),
              el('div', { className: 'text-slate-400 text-[11px]' }, `${log.sites?.name || ''} • ${new Date(log.clock_in).toLocaleDateString('en-SG')} ${new Date(log.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
            )
          ),
          el('div', { className: 'flex items-center gap-2' },
            !log.clock_out ? el('button', {
              onClick: function () { forceClockOut(log); },
              className: 'bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1'
            }, el(CheckCircle2, { size: 12 }), ' Force Out') : el('div', { className: 'text-right font-mono' },
              el('div', { className: 'font-semibold text-slate-200' }, `${log.regular_hours}h`),
              log.ot_hours > 0 && el('div', { className: `font-bold text-[11px] ${log.ot_status === 'Approved' ? 'text-emerald-400' : log.ot_status === 'Rejected' ? 'text-rose-400 line-through' : 'text-amber-400'}` },
                `+${log.ot_hours}h (${log.ot_status})`
              )
            ),
            el('button', { onClick: function () { deleteLog(log); }, className: 'text-slate-500 hover:text-rose-400 p-1' }, el(Trash2, { size: 14 }))
          )
        );
      })
    )
  );
}
