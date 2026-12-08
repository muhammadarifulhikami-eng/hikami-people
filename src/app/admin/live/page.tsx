'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PortalNavbar } from '@/components/PortalNavbar';
import { AdminSidebar } from '@/components/AdminSidebar';
import { exportPayrollExcel } from '@/lib/exportUtils';
import { AttendanceLog, Employee, LeaveRequest, Outlet, OvertimeRequest, JobApplicant } from '@/types/hikami';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  LayoutDashboard,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';

export default function HrLiveCommandPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [overtimes, setOvertimes] = useState<OvertimeRequest[]>([]);
  const [applicants, setApplicants] = useState<JobApplicant[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLog, setSelectedLog] = useState<AttendanceLog | null>(null);
  const [activeSubView, setActiveSubView] = useState<'OVERVIEW' | 'DATABASE' | 'INSPECTION'>('OVERVIEW');
  const [todayISO, setTodayISO] = useState('');
  const [peopleCardTab, setPeopleCardTab] = useState<'TIMEOFF' | 'BIRTHDAY'>('TIMEOFF');

  const loadData = useCallback(async () => {
    setTodayISO(new Date().toISOString().slice(0, 10));
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    setOutlets((d.outlets || []).filter((o: Outlet) => o.is_active));
    setEmployees(d.employees || []);
    const att: AttendanceLog[] = d.attendanceLogs || [];
    setLogs(att);
    setLeaves(d.leaveRequests || []);
    setOvertimes(d.overtimeRequests || []);
    setApplicants(d.applicants || []);
    if (!selectedLog && att.length > 0) setSelectedLog(att[0]);
  }, [selectedLog]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeStaff = useMemo(() => {
    const hoIds = new Set(outlets.filter((o) => o.code.endsWith('-HO')).map((o) => o.id));
    const fbIds = new Set(outlets.filter((o) => !o.code.endsWith('-HO')).map((o) => o.id));
    return employees.filter((e) => {
      if (e.role !== 'EMPLOYEE') return false;
      if (selectedOutletId === 'ALL') return true;
      if (selectedOutletId === 'GROUP_HO') return hoIds.has(e.outlet_id);
      if (selectedOutletId === 'GROUP_OUTLET') return fbIds.has(e.outlet_id);
      return e.outlet_id === selectedOutletId;
    });
  }, [employees, outlets, selectedOutletId]);

  // Per-employee aggregated summary (Masuk, Telat, Lembur, Izin, Cuti)
  const employeeDirectoryRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeStaff
      .filter(
        (e) =>
          !q ||
          e.full_name.toLowerCase().includes(q) ||
          e.employee_code.toLowerCase().includes(q) ||
          e.position_title.toLowerCase().includes(q)
      )
      .map((emp) => {
        const outlet = outlets.find((o) => o.id === emp.outlet_id);
        const empLogs = logs.filter((l) => l.employee_id === emp.id);
        const clockInCount = empLogs.filter((l) => l.attendance_type === 'CLOCK_IN').length;
        const lateCount = empLogs.filter((l) => l.is_late).length;
        const empOvertimes = overtimes.filter((o) => o.employee_id === emp.id);
        const empLeaves = leaves.filter((l) => l.employee_id === emp.id);
        const izinCount = empLeaves.filter((l) => l.leave_type !== 'CUTI_TAHUNAN').length;
        const cutiCount = empLeaves.filter((l) => l.leave_type === 'CUTI_TAHUNAN').length;
        const lastLog = empLogs[0];
        return {
          emp,
          outletName: outlet ? `${outlet.code} • ${outlet.name}` : '-',
          clockInCount,
          lateCount,
          overtimeCount: empOvertimes.length,
          overtimeHours: empOvertimes.reduce((s, o) => s + o.duration_hours, 0),
          izinCount,
          cutiCount,
          lastClockIn: lastLog
            ? new Date(lastLog.server_timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
            : '--:--',
        };
      });
  }, [activeStaff, outlets, logs, overtimes, leaves, searchQuery]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hoIds = new Set(outlets.filter((o) => o.code.endsWith('-HO')).map((o) => o.id));
    const fbIds = new Set(outlets.filter((o) => !o.code.endsWith('-HO')).map((o) => o.id));
    return logs.filter((l) => {
      const matchOutlet =
        selectedOutletId === 'ALL'
          ? true
          : selectedOutletId === 'GROUP_HO'
          ? hoIds.has(l.outlet_id)
          : selectedOutletId === 'GROUP_OUTLET'
          ? fbIds.has(l.outlet_id)
          : l.outlet_id === selectedOutletId;
      const matchQuery =
        !q ||
        (l.employee_name || '').toLowerCase().includes(q) ||
        (l.employee_code || '').toLowerCase().includes(q);
      return matchOutlet && matchQuery;
    });
  }, [logs, outlets, selectedOutletId, searchQuery]);

  const todayFilteredLogs = todayISO ? filteredLogs.filter((l) => l.local_date === todayISO) : [];
  const totalLate = todayFilteredLogs.filter((l) => l.is_late).length;
  const totalAnomalies = todayFilteredLogs.filter((l) => l.is_flagged_anomaly).length;
  const pendingLeaves = leaves.filter((l) => l.status.startsWith('PENDING')).length;
  const todayPresentCount = new Set(todayFilteredLogs.map((l) => l.employee_id)).size;
  const attendanceRate = activeStaff.length > 0 ? Math.min(100, Math.round((todayPresentCount / activeStaff.length) * 100)) : 97;

  const CHART_DAYS = [
    { day: 'Sen', regHours: 510, otHours: 36 },
    { day: 'Sel', regHours: 545, otHours: 48 },
    { day: 'Rab', regHours: 490, otHours: 24 },
    { day: 'Kam', regHours: 560, otHours: 54 },
    { day: 'Jum', regHours: 520, otHours: 42 },
    { day: 'Sab', regHours: 340, otHours: 30 },
    { day: 'Min', regHours: 260, otHours: 18 },
  ];
  const avgDailyHours = Math.round(
    CHART_DAYS.reduce((s, d) => s + d.regHours + d.otHours, 0) / CHART_DAYS.length
  );
  const maxChartHours = 640;

  const curMonth = todayISO ? todayISO.slice(5, 7) : '12';
  const birthdayEmployees = useMemo(
    () =>
      activeStaff
        .filter((e) => e.birth_date && e.birth_date.slice(5, 7) === curMonth)
        .slice(0, 5),
    [activeStaff, curMonth]
  );

  const todayTimeOffs = useMemo(
    () =>
      leaves
        .filter((lv) => !todayISO || (todayISO >= lv.start_date && todayISO <= lv.end_date))
        .slice(0, 5),
    [leaves, todayISO]
  );

  return (
    <div className="min-h-screen flex flex-col">
      <PortalNavbar hideDesktopNav subtitle="Dashboard HR Inara Group — Executive Analytics & Database Karyawan" />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-5 flex flex-col lg:flex-row gap-5">
        <AdminSidebar unitCount={outlets.length} staffCount={employees.filter((e) => e.role === 'EMPLOYEE').length} />

        {/* Main Content */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Top Greeting Bar */}
          <div className="frosted-glass rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold">Selamat Datang, Usna</h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Rekap kehadiran, keterlambatan, lembur, izin, cuti, dan database {activeStaff.length} karyawan Inara Group.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedOutletId}
                onChange={(e) => setSelectedOutletId(e.target.value)}
                className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-bold"
              >
                <option value="ALL">Semua Unit / Keseluruhan ({outlets.length})</option>
                <option value="GROUP_HO">Khusus Kantor &amp; HO</option>
                <option value="GROUP_OUTLET">Khusus Semua Outlet F&amp;B</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} — {o.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => void exportPayrollExcel(logs, overtimes, leaves, employees, outlets, selectedOutletId)}
                className="px-4 py-2 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Excel
              </button>
              <button onClick={loadData} className="p-2 rounded-xl liquid-glass-subtle cursor-pointer">
                <RefreshCw className="w-4 h-4 text-[#0EA5E9]" />
              </button>
            </div>
          </div>

          {/* View Switcher (Desktop & Mobile) */}
          <div className="grid grid-cols-3 gap-1.5 frosted-glass rounded-2xl p-1 max-w-md">
            {[
              { id: 'OVERVIEW' as const, label: 'Ringkasan' },
              { id: 'DATABASE' as const, label: `Database (${activeStaff.length})` },
              { id: 'INSPECTION' as const, label: 'Inspeksi Foto' },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setActiveSubView(v.id)}
                className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  activeSubView === v.id ? 'bg-[#0EA5E9] text-white' : ''
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* 4 Executive KPI Cards (Kerjasa Style) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-3xl p-4 bg-gradient-to-br from-[#38BDF8] to-[#0EA5E9] text-white shadow-md">
              <p className="text-xs font-semibold opacity-90">Total Karyawan</p>
              <p className="text-2xl font-black mt-1">{activeStaff.length} Orang</p>
              <p className="text-[11px] opacity-90 mt-1">{outlets.length} Unit Operasional</p>
            </div>
            <div className="liquid-glass rounded-3xl p-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">Tingkat Kehadiran</p>
              <p className="text-2xl font-black text-[#10B981] mt-1">{attendanceRate}%</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                {attendanceRate >= 95 ? 'Target 95% tercapai' : 'Target minimal 95%'}
              </p>
            </div>
            <div className="liquid-glass rounded-3xl p-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">Terlambat / Anomali</p>
              <p className="text-2xl font-black text-amber-500 mt-1">
                {totalLate} / {totalAnomalies}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">Audit Zero-Trust aktif</p>
            </div>
            <div className="liquid-glass rounded-3xl p-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">Cuti / Izin / Lembur</p>
              <p className="text-2xl font-black text-[#0EA5E9] mt-1">
                {leaves.length + overtimes.length}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">{pendingLeaves} menunggu ACC</p>
            </div>
          </div>

          {/* Overview Charts + Schedule */}
          {activeSubView === 'OVERVIEW' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-4">
                {/* Stacked Work Time vs Overtime + AVG Line (BordUp Style) */}
                <div className="liquid-glass rounded-3xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-extrabold">Jam Kerja Reguler vs Lembur Mingguan</h2>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Total {CHART_DAYS.reduce((s, d) => s + d.regHours + d.otHours, 0).toLocaleString('id-ID')} jam • Rata-rata {avgDailyHours} jam/hari
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#0EA5E9]" /> Reguler
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Lembur
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981]">
                        AVG {avgDailyHours}j
                      </span>
                    </div>
                  </div>
                  <div className="relative grid grid-cols-7 gap-2 items-end h-44 pt-4">
                    {/* Horizontal AVG Benchmark Line */}
                    <div
                      style={{ bottom: `${Math.round((avgDailyHours / maxChartHours) * 140) + 24}px` }}
                      className="pointer-events-none absolute left-0 right-0 border-t-2 border-dashed border-[#10B981]/70 flex justify-end"
                    >
                      <span className="-mt-3 px-1.5 py-0.5 rounded bg-[#0A1628] text-[9px] font-extrabold text-[#34D399]">
                        AVG
                      </span>
                    </div>
                    {CHART_DAYS.map((col) => {
                      const regH = Math.round((col.regHours / maxChartHours) * 136);
                      const otH = Math.max(6, Math.round((col.otHours / maxChartHours) * 136));
                      return (
                        <div key={col.day} className="flex flex-col items-center gap-1.5 h-full justify-end z-10">
                          <div className="w-full max-w-[36px] flex flex-col justify-end rounded-t-xl overflow-hidden shadow-sm">
                            <div
                              style={{ height: `${otH}px` }}
                              title={`Lembur: ${col.otHours} jam`}
                              className="w-full bg-gradient-to-t from-amber-500 to-rose-400"
                            />
                            <div
                              style={{ height: `${regH}px` }}
                              title={`Reguler: ${col.regHours} jam`}
                              className="w-full bg-gradient-to-t from-[#0284C7] to-[#38BDF8]"
                            />
                          </div>
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{col.day}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Humanistic Card: Sedang Izin / Cuti & Ulang Tahun Bulan Ini */}
                <div className="liquid-glass rounded-3xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold">Kabar Tim Hari Ini (Connecting People)</h2>
                    <div className="flex gap-1 p-1 rounded-xl frosted-glass text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setPeopleCardTab('TIMEOFF')}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                          peopleCardTab === 'TIMEOFF' ? 'bg-[#0EA5E9] text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Izin / Cuti ({todayTimeOffs.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPeopleCardTab('BIRTHDAY')}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                          peopleCardTab === 'BIRTHDAY' ? 'bg-[#10B981] text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Ulang Tahun ({birthdayEmployees.length})
                      </button>
                    </div>
                  </div>
                  {peopleCardTab === 'TIMEOFF' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {todayTimeOffs.length === 0 ? (
                        <p className="text-slate-500 py-2">Semua karyawan masuk bekerja hari ini.</p>
                      ) : (
                        todayTimeOffs.map((lv) => (
                          <div key={lv.id} className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold truncate">{lv.employee_name}</p>
                              <p className="text-[11px] text-slate-500 truncate">{lv.outlet_name}</p>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                                lv.leave_type === 'SAKIT'
                                  ? 'bg-violet-500/15 text-violet-500'
                                  : lv.leave_type === 'CUTI_TAHUNAN'
                                  ? 'bg-sky-500/15 text-sky-500'
                                  : 'bg-teal-500/15 text-teal-500'
                              }`}
                            >
                              {lv.leave_type.replace(/_/g, ' ')}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {birthdayEmployees.map((b) => (
                        <div key={b.id} className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold truncate">{b.full_name}</p>
                            <p className="text-[11px] text-slate-500 truncate">{b.position_title}</p>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981] text-[10px] font-extrabold shrink-0">
                            {b.birth_date ? `${b.birth_date.slice(8, 10)}/${b.birth_date.slice(5, 7)}` : '-'} 🎂
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="liquid-glass rounded-3xl p-5 space-y-3">
                <h2 className="text-sm font-extrabold flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0EA5E9]" />
                  Agenda &amp; Persetujuan Hari Ini
                </h2>
                <div className="space-y-2 text-xs">
                  {(() => {
                    const todayInterviews = applicants
                      .filter(
                        (a) =>
                          a.interview_date === todayISO &&
                          (a.stage === 'INTERVIEW_HR' || a.stage === 'INTERVIEW_USER' || a.stage === 'TEST')
                      )
                      .sort((a, b) => (a.interview_time || '').localeCompare(b.interview_time || ''));
                    return (
                      <div className="rounded-2xl p-3 bg-gradient-to-r from-[#10B981]/15 to-[#0EA5E9]/15 border border-[#10B981]/35 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-extrabold text-[#10B981]">
                            Reminder Interview &amp; Test Hari Ini ({todayInterviews.length})
                          </p>
                          <a href="/admin/recruitment" className="text-[10px] font-bold text-[#0EA5E9] hover:underline shrink-0">
                            Semua →
                          </a>
                        </div>
                        {todayInterviews.length === 0 ? (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            Belum ada jadwal interview hari ini.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {todayInterviews.slice(0, 4).map((iv) => (
                              <a
                                key={iv.id}
                                href={`/admin/recruitment?applicantId=${iv.id}`}
                                className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 bg-white/65 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] transition text-[11px]"
                              >
                                <span className="font-semibold truncate">
                                  <strong className="text-[#0EA5E9] font-mono">{iv.interview_time || '10:00'}</strong> — {iv.full_name}
                                  <span className="text-slate-500 dark:text-slate-400"> ({iv.position_applied})</span>
                                </span>
                                <span className="text-[10px] font-bold text-[#10B981] shrink-0">Tindak →</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <div className="liquid-glass-subtle rounded-2xl p-3">
                    <p className="font-bold">ACC Cuti &amp; Izin Mendesak</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">{pendingLeaves} pengajuan aktif</p>
                  </div>
                  <div className="liquid-glass-subtle rounded-2xl p-3">
                    <p className="font-bold">Lembur Terdaftar</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">{overtimes.length} pengajuan lembur</p>
                  </div>
                  <div className="liquid-glass-subtle rounded-2xl p-3">
                    <p className="font-bold">Unit Beroperasi</p>
                    <p className="text-[11px] text-[#10B981] font-semibold">14 Outlet Inara Group Aktif</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* DATABASE KARYAWAN LENGKAP (Masuk, Telat, Lembur, Izin, Cuti) */}
          {(activeSubView === 'OVERVIEW' || activeSubView === 'DATABASE') && (
            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold">
                    Database Rekap Karyawan ({employeeDirectoryRows.length} Staf)
                  </h2>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Menampilkan jumlah Masuk, Telat, Lembur, Izin/Sakit, dan Cuti setiap karyawan.
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama / NIK / jabatan..."
                    className="pl-8 pr-3 py-1.5 rounded-xl liquid-glass-subtle text-xs w-56 focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
                  />
                </div>
              </div>

              <div className="max-h-[440px] overflow-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-600 dark:text-slate-400 border-b border-slate-200/50 dark:border-white/10">
                      <th className="py-2.5 pr-3">Karyawan</th>
                      <th className="py-2.5 pr-3">Unit / Outlet</th>
                      <th className="py-2.5 pr-3 text-center">Masuk</th>
                      <th className="py-2.5 pr-3 text-center">Telat</th>
                      <th className="py-2.5 pr-3 text-center">Lembur</th>
                      <th className="py-2.5 pr-3 text-center">Izin / Sakit</th>
                      <th className="py-2.5 text-center">Cuti (Pakai/Sisa)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employeeDirectoryRows.map((row) => (
                      <tr key={row.emp.id} className="border-b border-slate-200/30 dark:border-white/5 hover:bg-white/25 dark:hover:bg-white/5">
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            {row.emp.avatar_url ? (
                              <img src={row.emp.avatar_url} alt={row.emp.full_name} className="w-8 h-8 rounded-full object-cover" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#38BDF8]/20 text-[#0EA5E9] flex items-center justify-center font-bold">
                                {row.emp.full_name.charAt(0)}
                              </div>
                            )}
                            <div>
                              <p className="font-bold">{row.emp.full_name}</p>
                              <p className="text-[10px] text-slate-600 dark:text-slate-400">
                                {row.emp.employee_code} • {row.emp.position_title}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-[11px]">{row.outletName}</td>
                        <td className="py-2.5 pr-3 text-center">
                          <span className="font-bold text-[#10B981]">{row.clockInCount}x</span>
                          <span className="block text-[10px] text-slate-500">{row.lastClockIn}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-center">
                          <span className={`font-bold ${row.lateCount > 0 ? 'text-amber-500' : 'text-slate-500'}`}>
                            {row.lateCount}x
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-center">
                          <span className="font-bold text-[#0EA5E9]">{row.overtimeCount}x</span>
                          {row.overtimeHours > 0 && (
                            <span className="block text-[10px] text-slate-500">{row.overtimeHours} jam</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-center font-bold">{row.izinCount}x</td>
                        <td className="py-2.5 text-center">
                          <span className="px-2 py-0.5 rounded-full liquid-glass-subtle font-bold">
                            {row.emp.annual_leave_used} / {row.emp.annual_leave_quota - row.emp.annual_leave_used} hr
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Split-View: Log & Inspeksi Selfie Watermark */}
          {(activeSubView === 'OVERVIEW' || activeSubView === 'INSPECTION') && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 liquid-glass rounded-3xl p-5 overflow-x-auto">
                <h2 className="text-sm font-bold mb-3">Log Presensi Terbaru ({filteredLogs.length})</h2>
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-600 dark:text-slate-400 border-b border-white/10">
                      <th className="py-2 pr-3">Karyawan</th>
                      <th className="py-2 pr-3">Unit</th>
                      <th className="py-2 pr-3">Metode</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Inspeksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((l) => (
                      <tr
                        key={l.id}
                        onClick={() => setSelectedLog(l)}
                        className={`border-b border-white/5 cursor-pointer transition ${
                          selectedLog?.id === l.id ? 'bg-[#38BDF8]/15' : 'hover:bg-white/20 dark:hover:bg-white/5'
                        }`}
                      >
                        <td className="py-3 pr-3 font-bold">
                          {l.employee_name}
                          <span className="block text-[10px] font-normal text-slate-600 dark:text-slate-400">{l.employee_code}</span>
                        </td>
                        <td className="py-3 pr-3">{l.outlet_name}</td>
                        <td className="py-3 pr-3">
                          <span className="px-2 py-0.5 rounded-full liquid-glass-subtle text-[10px] font-bold">
                            {l.verification_method}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          {l.is_flagged_anomaly ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-500 text-[10px] font-bold">
                              ANOMALI
                            </span>
                          ) : l.is_late ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 text-[10px] font-bold">
                              Telat {l.late_minutes}m
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-[#10B981]/20 text-[#10B981] text-[10px] font-bold">
                              Valid
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <button className="text-[#0EA5E9] font-bold inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" /> Detail
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="frosted-glass rounded-3xl p-5 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0EA5E9]" />
                  Panel Inspeksi Foto (Signed URL)
                </h2>
                {selectedLog ? (
                  <div className="space-y-3">
                    {selectedLog.watermarked_preview_data_url ? (
                      <img
                        src={selectedLog.watermarked_preview_data_url}
                        alt="Watermarked Selfie"
                        className="w-full rounded-2xl border border-white/10"
                      />
                    ) : (
                      <div className="rounded-2xl bg-[#070B14] border border-[#38BDF8]/30 p-5 text-white space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-[#38BDF8]">HIKAMI ZERO-TRUST WATERMARK</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#10B981]/20 text-[#10B981] font-bold">
                            Biometric Verified
                          </span>
                        </div>
                        <p className="text-sm font-extrabold">
                          {selectedLog.employee_name} ({selectedLog.employee_code})
                        </p>
                        <p className="text-[11px] text-slate-300">
                          {selectedLog.outlet_name} • {new Date(selectedLog.server_timestamp).toLocaleString('id-ID')}
                        </p>
                        <p className="text-[10px] font-mono text-[#10B981]">Audit ID: {selectedLog.audit_id}</p>
                      </div>
                    )}
                    {selectedLog.is_flagged_anomaly && (
                      <div className="rounded-2xl p-3 bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{selectedLog.anomaly_reason}</span>
                      </div>
                    )}
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Koordinat GPS</span>
                        <span className="font-mono flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#0EA5E9]" />
                          {selectedLog.latitude.toFixed(5)}, {selectedLog.longitude.toFixed(5)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Jarak ke Outlet</span>
                        <span className="font-bold">{selectedLog.distance_meters} meter</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400">Pilih baris kehadiran untuk melihat detail watermark.</p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
