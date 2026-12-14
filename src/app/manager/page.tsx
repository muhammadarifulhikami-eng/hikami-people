'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PortalNavbar } from '@/components/PortalNavbar';
import {
  AttendanceLog,
  Employee,
  LeaveRequest,
  Outlet,
  OvertimeRequest,
  Shift,
  ShiftSwapRequest,
} from '@/types/hikami';
import { Calendar, Check, Clock, RefreshCw, Users, X, ArrowLeftRight } from 'lucide-react';

export default function OutletManagerPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [overtimeRequests, setOvertimeRequests] = useState<OvertimeRequest[]>([]);
  const [shiftSwaps, setShiftSwaps] = useState<ShiftSwapRequest[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>('ALL');
  const [staffSearch, setStaffSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [weeklySchedule, setWeeklySchedule] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    setOutlets((d.outlets || []).filter((o: Outlet) => o.is_active));
    setEmployees(d.employees || []);
    setShifts(d.shifts || []);
    setAttendanceLogs(d.attendanceLogs || []);
    setLeaveRequests(d.leaveRequests || []);
    setOvertimeRequests(d.overtimeRequests || []);
    setShiftSwaps(d.shiftSwaps || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleLeaveAction(id: string, action: 'APPROVE' | 'REJECT') {
    await fetch('/api/leaves', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, actorRole: 'OUTLET_MANAGER' }),
    });
    await loadData();
    notify(action === 'APPROVE' ? 'Pengajuan disetujui Level 1.' : 'Pengajuan ditolak.');
  }

  async function handleOvertimeAction(id: string, action: 'APPROVE' | 'REJECT') {
    await fetch('/api/overtime', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, actorRole: 'OUTLET_MANAGER' }),
    });
    await loadData();
    notify('Status lembur diperbarui.');
  }

  async function handleSwapAction(id: string, action: 'APPROVED' | 'REJECTED') {
    await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'REVIEW_SHIFT_SWAP', id, action }),
    });
    await loadData();
    notify('Tukar shift diperbarui.');
  }

  const filteredLeaves = useMemo(
    () =>
      leaveRequests.filter(
        (l) => l.status === 'PENDING_MANAGER' && (selectedOutletId === 'ALL' || l.outlet_id === selectedOutletId)
      ),
    [leaveRequests, selectedOutletId]
  );

  const filteredOvertimes = useMemo(
    () =>
      overtimeRequests.filter(
        (o) => o.status === 'PENDING_MANAGER' && (selectedOutletId === 'ALL' || o.outlet_id === selectedOutletId)
      ),
    [overtimeRequests, selectedOutletId]
  );

  const filteredLogs = useMemo(
    () => attendanceLogs.filter((l) => selectedOutletId === 'ALL' || l.outlet_id === selectedOutletId),
    [attendanceLogs, selectedOutletId]
  );

  const branchStaff = useMemo(
    () =>
      employees.filter(
        (e) =>
          e.role === 'EMPLOYEE' &&
          (selectedOutletId === 'ALL' || e.outlet_id === selectedOutletId) &&
          (!staffSearch.trim() ||
            e.full_name.toLowerCase().includes(staffSearch.toLowerCase()) ||
            e.employee_code.toLowerCase().includes(staffSearch.toLowerCase()))
      ),
    [employees, selectedOutletId, staffSearch]
  );

  const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  return (
    <div className="min-h-screen flex flex-col">
      <PortalNavbar subtitle="Portal 2: Outlet Manager / Supervisor (Approver Level 1)" />

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {/* Filter Bar */}
        <div className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-light-on-surface">Dashboard Outlet Manager</h1>
            <p className="text-xs text-light-on-surface-variant">
              Izin, Sakit &amp; Izin Mendesak berstatus FINAL di Level 1 • Cuti &amp; Lembur diteruskan ke HR Admin.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedOutletId}
              onChange={(e) => setSelectedOutletId(e.target.value)}
              className="px-3.5 py-2 rounded-xl stitch-input text-xs font-semibold"
            >
              <option value="ALL">Semua Cabang ({outlets.length || 14})</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.code})
                </option>
              ))}
            </select>
            <button onClick={loadData} className="p-2 rounded-xl btn-stitch-glass cursor-pointer text-cobalt-brand">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3 Vibrant Stitch KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl p-5 bg-gradient-to-br from-cobalt-brand to-light-primary text-white shadow-lg shadow-cobalt-brand/25 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold opacity-90">Antrean Verifikasi Level 1</p>
              <Calendar className="w-4 h-4 opacity-80" />
            </div>
            <div className="flex items-baseline justify-between mt-2">
              <p className="text-3xl font-black">{filteredLeaves.length} Berkas</p>
              <span className="text-xs font-bold opacity-90">Level 1</span>
            </div>
            <p className="text-[11px] opacity-85 mt-3 pt-2 border-t border-white/15">FINAL di Outlet Manager</p>
          </div>

          <div className="rounded-2xl p-5 bg-gradient-to-br from-violet-brand to-light-tertiary text-white shadow-lg shadow-violet-brand/25 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold opacity-90">Tukar Shift &amp; Lembur</p>
              <RefreshCw className="w-4 h-4 opacity-80" />
            </div>
            <div className="flex items-baseline justify-between mt-2">
              <p className="text-3xl font-black">{filteredOvertimes.length} Lembur</p>
              <span className="text-xs font-bold opacity-90">Cabang Aktif</span>
            </div>
            <p className="text-[11px] opacity-85 mt-3 pt-2 border-t border-white/15">Menunggu persetujuan kru &amp; manajer</p>
          </div>

          <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-brand to-light-secondary text-white shadow-lg shadow-emerald-brand/25 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold opacity-90">Kehadiran Cabang Hari Ini</p>
              <Check className="w-4 h-4 opacity-80" />
            </div>
            <div className="flex items-baseline justify-between mt-2">
              <p className="text-3xl font-black">{branchStaff.length} Staf</p>
              <span className="text-xs font-bold opacity-90">Live GPS</span>
            </div>
            <p className="text-[11px] opacity-85 mt-3 pt-2 border-t border-white/15">Terpantau GPS &amp; Wi-Fi BSSID</p>
          </div>
        </div>

        {toast && (
          <div className="rounded-2xl p-3 bg-emerald-brand/15 border border-[#10B981]/40 text-emerald-brand text-xs font-bold">
            {toast}
          </div>
        )}

        {/* Approver Level 1 Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Izin, Sakit, Mendesak, Cuti */}
          <div className="lg:col-span-2 glass-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-light-on-surface flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cobalt-brand" />
              Antrean Verifikasi Level 1 (Cuti / Izin / Sakit / Mendesak)
            </h2>
            {filteredLeaves.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Tidak ada pengajuan menunggu verifikasi Manager.</p>
            ) : (
              <div className="space-y-2.5">
                {filteredLeaves.map((lv) => (
                  <div key={lv.id} className="liquid-glass-subtle rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#38BDF8]/20 text-[#38BDF8]">
                          {lv.leave_type.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                          {lv.leave_type === 'CUTI_TAHUNAN' ? '→ Diteruskan ke HR' : '→ FINAL di Manager'}
                        </span>
                      </div>
                      <p className="text-xs font-bold">
                        {lv.employee_name} ({lv.employee_code}) • {lv.outlet_name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lv.start_date} s/d {lv.end_date} ({lv.working_days} hr) — {lv.reason}
                      </p>
                      {lv.attachment_name && (
                        <p className="text-[11px] text-emerald-brand font-semibold">Lampiran: {lv.attachment_name}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleLeaveAction(lv.id, 'APPROVE')}
                        className="px-3 py-1.5 rounded-xl btn-stitch-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Setujui
                      </button>
                      <button
                        onClick={() => handleLeaveAction(lv.id, 'REJECT')}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lembur & Tukar Shift */}
          <div className="liquid-glass rounded-3xl p-5 space-y-4">
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-brand" />
                Lembur Menunggu ACC
              </h2>
              {filteredOvertimes.length === 0 ? (
                <p className="text-xs text-slate-500">Tidak ada pengajuan lembur baru.</p>
              ) : (
                filteredOvertimes.map((ot) => (
                  <div key={ot.id} className="liquid-glass-subtle rounded-2xl p-3 space-y-2 text-xs">
                    <p className="font-bold">
                      {ot.employee_name} • {ot.duration_hours} jam
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {ot.overtime_date} ({ot.start_time}–{ot.end_time})
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleOvertimeAction(ot.id, 'APPROVE')}
                        className="flex-1 py-1.5 rounded-xl bg-emerald-brand text-[#0A1628] font-bold cursor-pointer"
                      >
                        ACC
                      </button>
                      <button
                        onClick={() => handleOvertimeAction(ot.id, 'REJECT')}
                        className="flex-1 py-1.5 rounded-xl bg-rose-500/20 text-rose-400 font-bold cursor-pointer"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-[#38BDF8]" />
                Tukar Shift Kru
              </h2>
              {shiftSwaps
                .filter((s) => s.status === 'PENDING_MANAGER')
                .map((s) => (
                  <div key={s.id} className="liquid-glass-subtle rounded-2xl p-3 space-y-2 text-xs">
                    <p className="font-bold">
                      {s.requester_name} ↔ {s.target_employee_name}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {s.swap_date} • {s.from_shift} → {s.to_shift}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleSwapAction(s.id, 'APPROVED')}
                        className="flex-1 py-1.5 rounded-xl bg-[#38BDF8] text-[#0A1628] font-bold cursor-pointer"
                      >
                        Setujui
                      </button>
                      <button
                        onClick={() => handleSwapAction(s.id, 'REJECTED')}
                        className="flex-1 py-1.5 rounded-xl bg-rose-500/20 text-rose-400 font-bold cursor-pointer"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Weekly Shift Scheduler */}
        <div className="liquid-glass rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#38BDF8]" />
              Jadwal Shift Mingguan Cabang ({branchStaff.length} Staf)
            </h2>
            <input
              value={staffSearch}
              onChange={(e) => setStaffSearch(e.target.value)}
              placeholder="Cari nama / NIK staf..."
              className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-xs focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
            />
          </div>
          <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-slate-600 dark:text-slate-400 border-b border-white/10">
                <th className="py-2 pr-4">Karyawan</th>
                {DAYS.map((d) => (
                  <th key={d} className="py-2 px-2 text-center">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {branchStaff.map((emp) => (
                <tr key={emp.id} className="border-b border-white/5">
                  <td className="py-2.5 pr-4 font-bold whitespace-nowrap">
                    {emp.full_name}
                    <span className="block text-[10px] font-normal text-slate-600 dark:text-slate-400">{emp.employee_code}</span>
                  </td>
                  {DAYS.map((d) => {
                    const key = `${emp.id}_${d}`;
                    const val = weeklySchedule[key] || shifts[0]?.code || 'PAGI';
                    return (
                      <td key={d} className="py-2 px-1 text-center">
                        <select
                          value={val}
                          onChange={(e) => setWeeklySchedule((prev) => ({ ...prev, [key]: e.target.value }))}
                          className="px-2 py-1 rounded-lg liquid-glass-subtle text-[11px] font-bold"
                        >
                          {shifts.map((sh) => (
                            <option key={sh.id} value={sh.code}>
                              {sh.code}
                            </option>
                          ))}
                          <option value="OFF">LIBUR</option>
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>

        {/* Live Branch Attendance */}
        <div className="liquid-glass rounded-3xl p-5 space-y-3">
          <h2 className="text-sm font-bold">Monitoring Kehadiran Real-Time Cabang</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {filteredLogs.slice(0, 6).map((l) => (
              <div key={l.id} className="liquid-glass-subtle rounded-2xl p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between font-bold">
                  <span>{l.employee_name}</span>
                  <span className={l.is_late ? 'text-amber-400' : 'text-emerald-brand'}>
                    {l.is_late ? `Telat ${l.late_minutes}m` : 'Tepat Waktu'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {l.outlet_name} • {l.verification_method}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
