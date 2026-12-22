import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { CalendarDays, AlertTriangle, Settings2 } from 'lucide-react';

const el = React.createElement;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PRESETS = [
  { label: '9am–6pm (8h)', start: '09:00', end: '18:00', brk: 60, off: false },
  { label: '8am–5pm (8h)', start: '08:00', end: '17:00', brk: 60, off: false },
  { label: '8am–6pm (9h)', start: '08:00', end: '18:00', brk: 60, off: false },
  { label: 'Half Day (4h)', start: '09:00', end: '13:00', brk: 0, off: false },
  { label: 'Rest / Off Day', start: '00:00', end: '00:00', brk: 0, off: true }
];

export default function RosterTab({ profile }) {
  const canEdit = profile.role === 'admin' || profile.role === 'supervisor';
  const [weekStartDay, setWeekStartDay] = useState(1);
  const [refDate, setRefDate] = useState(new Date().toISOString().slice(0, 10));
  const [staffList, setStaffList] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(profile.id);
  const [entries, setEntries] = useState([]);

  useEffect(function () {
    supabase.from('app_settings').select('*').eq('id', 1).single()
      .then(function ({ data }) { if (data) setWeekStartDay(data.week_start_day); });
    if (profile.role === 'admin') {
      supabase.from('profiles').select('id, full_name').eq('is_active', true).order('full_name')
        .then(function ({ data }) { if (data) setStaffList(data); });
    } else if (profile.role === 'supervisor') {
      supabase.from('profiles').select('id, full_name').or(`id.eq.${profile.id},supervisor_id.eq.${profile.id}`).order('full_name')
        .then(function ({ data }) { if (data) setStaffList(data); });
    }
  }, []);

  // Build 7-day cycle starting from Admin's chosen weekStartDay
  const base = new Date(`${refDate}T00:00:00`);
  const diff = (base.getDay() - weekStartDay + 7) % 7;
  const cycleStart = new Date(base);
  cycleStart.setDate(base.getDate() - diff);

  const weekDates = Array.from({ length: 7 }, function (_, i) {
    const d = new Date(cycleStart);
    d.setDate(cycleStart.getDate() + i);
    return d.toISOString().slice(0, 10);
  });

  useEffect(function () {
    loadWeekRoster();
  }, [refDate, weekStartDay, selectedUserId]);

  async function loadWeekRoster() {
    const { data } = await supabase.from('rosters').select('*')
      .eq('user_id', selectedUserId)
      .gte('roster_date', weekDates[0])
      .lte('roster_date', weekDates[6]);
    if (data) setEntries(data);
  }

  async function saveWeekStart(dayNum) {
    setWeekStartDay(dayNum);
    await supabase.from('app_settings').update({ week_start_day: dayNum }).eq('id', 1);
  }

  async function assignShift(dateStr, presetIdx) {
    const p = PRESETS[presetIdx];
    await supabase.from('rosters').upsert({
      user_id: selectedUserId,
      roster_date: dateStr,
      shift_label: p.label,
      start_time: p.start,
      end_time: p.end,
      break_mins: p.brk,
      is_off: p.off
    }, { onConflict: 'user_id,roster_date' });
    loadWeekRoster();
  }

  let totalScheduledHrs = 0;
  let workingDays = 0;
  weekDates.forEach(function (dt) {
    const row = entries.find(function (e) { return e.roster_date === dt; });
    if (row && !row.is_off) {
      workingDays += 1;
      const [sh, sm] = row.start_time.split(':').map(Number);
      const [eh, em] = row.end_time.split(':').map(Number);
      const mins = Math.max(0, (eh * 60 + em) - (sh * 60 + sm) - row.break_mins);
      totalScheduledHrs += mins / 60;
    }
  });

  const endDayName = DAYS[(weekStartDay + 6) % 7];
  const overMom44 = totalScheduledHrs > 44;
  const noRestDay = workingDays >= 7;

  return el('div', { className: 'space-y-4' },
    el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-3' },
      el('div', { className: 'flex justify-between items-center' },
        el('h2', { className: 'font-bold text-sm text-white flex items-center gap-1.5' },
          el(CalendarDays, { size: 16, className: 'text-cyan-400' }), ' Weekly Shift Roster'
        ),
        el('span', { className: 'text-[11px] font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-0.5 rounded-full' },
          `${DAYS[weekStartDay]} → ${endDayName} Cycle`
        )
      ),
      el('div', { className: `grid ${canEdit ? 'grid-cols-2' : 'grid-cols-1'} gap-2 text-xs` },
        el('input', {
          type: 'date', value: refDate, onChange: function (e) { setRefDate(e.target.value); },
          className: 'bg-slate-950 border border-slate-800 text-slate-200 rounded-xl p-2 font-medium'
        }),
        canEdit && el('select', {
          value: selectedUserId, onChange: function (e) { setSelectedUserId(e.target.value); },
          className: 'bg-slate-950 border border-slate-800 text-slate-200 rounded-xl p-2 font-semibold'
        }, staffList.map(function (s) { return el('option', { key: s.id, value: s.id }, s.full_name); }))
      ),
      profile.role === 'admin' && el('div', { className: 'flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs' },
        el('span', { className: 'text-slate-400 flex items-center gap-1.5' }, el(Settings2, { size: 13, className: 'text-cyan-400' }), ' Weekly Hours Counted From:'),
        el('select', {
          value: weekStartDay, onChange: function (e) { saveWeekStart(parseInt(e.target.value)); },
          className: 'bg-slate-900 border border-slate-700 text-white rounded-lg px-2 py-1 font-bold'
        }, DAYS.map(function (d, idx) { return el('option', { key: idx, value: idx }, `${d} to ${DAYS[(idx + 6) % 7]}`); }))
      ),
      el('div', { className: 'grid grid-cols-2 gap-2 pt-1' },
        el('div', { className: `p-3 rounded-xl border text-center ${overMom44 ? 'bg-amber-500/10 border-amber-500/40' : 'bg-slate-950 border-slate-800'}` },
          el('div', { className: `text-lg font-extrabold font-mono ${overMom44 ? 'text-amber-300' : 'text-white'}` }, `${totalScheduledHrs.toFixed(1)}h / 44h`),
          el('div', { className: 'text-[10px] font-semibold text-slate-400' }, 'MOM Weekly Standard')
        ),
        el('div', { className: `p-3 rounded-xl border text-center ${noRestDay ? 'bg-rose-500/10 border-rose-500/40' : 'bg-slate-950 border-slate-800'}` },
          el('div', { className: `text-lg font-extrabold font-mono ${noRestDay ? 'text-rose-300' : 'text-emerald-400'}` }, `${workingDays} / 6 Days`),
          el('div', { className: 'text-[10px] font-semibold text-slate-400' }, 'MOM Rest Day Rule')
        )
      ),
      (overMom44 || noRestDay) && el('div', { className: 'text-[11px] bg-amber-500/15 border border-amber-500/40 text-amber-200 p-2.5 rounded-xl flex items-start gap-2' },
        el(AlertTriangle, { size: 15, className: 'text-amber-400 shrink-0 mt-0.5' }),
        el('span', null,
          overMom44 ? `Scheduled ${totalScheduledHrs.toFixed(1)}h exceeds MOM 44h/week (+${(totalScheduledHrs - 44).toFixed(1)}h weekly OT). ` : '',
          noRestDay ? 'MOM requires at least 1 Rest Day per week (7th day triggers Rest Day pay).' : ''
        )
      )
    ),
    el('div', { className: 'bg-slate-900 p-4 rounded-2xl border border-slate-800 divide-y divide-slate-800 text-xs' },
      weekDates.map(function (dt) {
        const dObj = new Date(`${dt}T00:00:00`);
        const row = entries.find(function (e) { return e.roster_date === dt; });
        return el('div', { key: dt, className: 'py-2.5 flex items-center justify-between gap-2' },
          el('div', null,
            el('div', { className: 'font-bold text-slate-200' }, dObj.toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' })),
            el('div', { className: 'text-[11px] text-slate-400' }, row ? row.shift_label : 'Default Shift (9am–6pm)')
          ),
          canEdit
            ? el('select', {
                value: row ? PRESETS.findIndex(function (p) { return p.label === row.shift_label; }) : 0,
                onChange: function (e) { assignShift(dt, parseInt(e.target.value)); },
                className: 'bg-slate-950 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 font-semibold'
              }, PRESETS.map(function (p, i) { return el('option', { key: i, value: i }, p.label); }))
            : el('span', { className: `px-2.5 py-1 rounded-lg font-bold ${row?.is_off ? 'bg-slate-800 text-slate-400' : 'bg-cyan-500/15 text-cyan-300'}` },
                row ? row.shift_label : '9am–6pm (8h)'
              )
        );
      })
    )
  );
}
