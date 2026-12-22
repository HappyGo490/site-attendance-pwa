import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { Download, Plus } from 'lucide-react';

export default function AdminTab() {
  const [logs, setLogs] = useState([]);
  const [sites, setSites] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [newSite, setNewSite] = useState({ name: '', latitude: '', longitude: '', radius_meters: 100 });

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    const { data: l } = await supabase.from('attendance_logs').select('*, profiles(full_name), sites(name)').order('clock_in', { ascending: false }).limit(50);
    const { data: s } = await supabase.from('sites').select('*');
    const { data: p } = await supabase.from('profiles').select('*');
    if (l) setLogs(l);
    if (s) setSites(s);
    if (p) setEmployees(p);
  }

  async function addSite(e) {
    e.preventDefault();
    await supabase.from('sites').insert({
      name: newSite.name,
      latitude: parseFloat(newSite.latitude),
      longitude: parseFloat(newSite.longitude),
      radius_meters: parseInt(newSite.radius_meters)
    });
    setNewSite({ name: '', latitude: '', longitude: '', radius_meters: 100 });
    loadAll();
  }

  async function updateEmp(id, field, value) {
    await supabase.from('profiles').update({ [field]: value }).eq('id', id);
    loadAll();
  }

  function exportCsv() {
    const headers = ['Employee,Site,Date,Clock In,Clock Out,Status,Regular Hrs,OT Hrs'];
    const rows = logs.map(r => [
      r.profiles?.full_name,
      r.sites?.name,
      new Date(r.clock_in).toLocaleDateString(),
      new Date(r.clock_in).toLocaleTimeString(),
      r.clock_out ? new Date(r.clock_out).toLocaleTimeString() : 'Active',
      r.status,
      r.regular_hours,
      r.ot_hours
    ].join(','));
    const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-2xl shadow-sm border space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-bold text-sm text-slate-900">Daily Attendance Records</h2>
          <button onClick={exportCsv} className="bg-slate-900 text-white text-xs px-3 py-1.5 rounded-lg flex items-center gap-1">
            <Download size={14} /> Export CSV
          </button>
        </div>
        <div className="divide-y max-h-72 overflow-y-auto">
          {logs.map(log => (
            <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <img src={log.in_selfie_url} alt="In" className="w-9 h-9 rounded-full object-cover border" />
                <div>
                  <div className="font-semibold">
                    {log.profiles?.full_name}{' '}
                    <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] ${log.status === 'Late' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {log.status}
                    </span>
                  </div>
                  <div className="text-slate-400">
                    {log.sites?.name} • {new Date(log.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} -{' '}
                    {log.clock_out ? new Date(log.clock_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'In'}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-medium text-slate-700">Reg: {log.regular_hours}h</div>
                <div className="text-blue-600 font-semibold">OT: {log.ot_hours}h</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border space-y-3">
        <h2 className="font-bold text-sm text-slate-900">Employee Schedules & Site Assignment</h2>
        {employees.map(emp => (
          <div key={emp.id} className="p-3 bg-slate-50 rounded-xl space-y-2 text-xs">
            <div className="font-semibold text-slate-800">{emp.full_name} ({emp.role})</div>
            <div className="grid grid-cols-2 gap-2">
              <select value={emp.assigned_site_id || ''} onChange={e => updateEmp(emp.id, 'assigned_site_id', e.target.value)} className="border rounded p-1.5">
                <option value="">Select Site...</option>
                {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <div className="flex items-center gap-1">
                <span>Grace(m):</span>
                <input type="number" value={emp.grace_minutes} onChange={e => updateEmp(emp.id, 'grace_minutes', parseInt(e.target.value))} className="border rounded p-1 w-14" />
              </div>
              <input type="time" value={emp.shift_start} onChange={e => updateEmp(emp.id, 'shift_start', e.target.value)} className="border rounded p-1.5" />
              <input type="time" value={emp.shift_end} onChange={e => updateEmp(emp.id, 'shift_end', e.target.value)} className="border rounded p-1.5" />
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border space-y-3">
        <h2 className="font-bold text-sm text-slate-900">Manage Job Sites</h2>
        <form onSubmit={addSite} className="grid grid-cols-2 gap-2 text-xs">
          <input placeholder="Site Name" required value={newSite.name} onChange={e => setNewSite({ ...newSite, name: e.target.value })} className="border rounded p-2 col-span-2" />
          <input placeholder="Latitude (e.g. 1.3721)" required value={newSite.latitude} onChange={e => setNewSite({ ...newSite, latitude: e.target.value })} className="border rounded p-2" />
          <input placeholder="Longitude (e.g. 103.9474)" required value={newSite.longitude} onChange={e => setNewSite({ ...newSite, longitude: e.target.value })} className="border rounded p-2" />
          <input type="number" placeholder="Radius (m)" required value={newSite.radius_meters} onChange={e => setNewSite({ ...newSite, radius_meters: e.target.value })} className="border rounded p-2" />
          <button type="submit" className="bg-blue-600 text-white rounded p-2 font-semibold flex items-center justify-center gap-1">
            <Plus size={14} /> Add Site
          </button>
        </form>
        <div className="divide-y text-xs">
          {sites.map(s => (
            <div key={s.id} className="py-2 flex justify-between">
              <span className="font-medium">{s.name}</span>
              <span className="text-slate-400">{s.latitude}, {s.longitude} ({s.radius_meters}m)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
