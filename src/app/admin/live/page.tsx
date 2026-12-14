'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/AdminShell';
import { exportPayrollExcel } from '@/lib/exportUtils';
import { AttendanceLog, Employee, LeaveRequest, Outlet, OvertimeRequest, JobApplicant } from '@/types/hikami';
import {
  AlertTriangle,
  Briefcase,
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
    <AdminShell
      unitCount={outlets.length || 14}
      staffCount={employees.filter((e) => e.role === 'EMPLOYEE').length || 71}
      pendingCount={pendingLeaves}
    >
      {/* Top Page Title & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-container text-cobalt-brand flex items-center justify-center shrink-0">
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-light-on-surface tracking-tight">Dashboard HR</h1>
            <p className="text-xs text-light-on-surface-variant">
              Selamat datang kembali, Usna — Rekap kehadiran, lembur &amp; payroll {outlets.length || 14} unit Inara Group
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedOutletId}
            onChange={(e) => setSelectedOutletId(e.target.value)}
            className="px-3.5 py-2 rounded-xl stitch-input text-xs font-semibold text-light-on-surface"
          >
            <option value="ALL">Semua Unit ({outlets.length || 14})</option>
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
            className="px-4 py-2 rounded-xl btn-stitch-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Excel
          </button>
          <button
            onClick={loadData}
            aria-label="Muat Ulang Data"
            className="p-2 rounded-xl btn-stitch-glass cursor-pointer text-cobalt-brand"
          >
            <RefreshCw className="w-4 h-4" />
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
                  activeSubView === v.id ? 'bg-cobalt-brand text-white' : ''
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* 3 Vibrant Stitch KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-3xl p-5 bg-gradient-to-br from-cobalt-brand to-light-primary text-white shadow-lg shadow-cobalt-brand/25 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold opacity-90">Total Karyawan</p>
                <Users className="w-4 h-4 opacity-80" />
              </div>
              <div className="flex items-baseline justify-between mt-2">
                <p className="text-3xl font-black">{activeStaff.length} Orang</p>
                <span className="text-xs font-bold opacity-90">{attendanceRate}% Hadir</span>
              </div>
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/15 text-[11px]">
                <span className="opacity-90">{outlets.length} Unit Operasional Aktif</span>
                <Link href="/admin/hris" className="font-bold hover:underline">Kelola →</Link>
              </div>
            </div>

            <div className="rounded-3xl p-5 bg-gradient-to-br from-violet-brand to-light-tertiary text-white shadow-lg shadow-violet-brand/25 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold opacity-90">Pelamar &amp; Rekrutmen</p>
                <Briefcase className="w-4 h-4 opacity-80" />
              </div>
              <div className="flex items-baseline justify-between mt-2">
                <p className="text-3xl font-black">{applicants.length} Pelamar</p>
                <span className="text-xs font-bold opacity-90">10 Lowongan</span>
              </div>
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/15 text-[11px]">
                <span className="opacity-90">{pendingLeaves} Jadwal &amp; Pengajuan</span>
                <Link href="/admin/recruitment" className="font-bold hover:underline">Pipeline →</Link>
              </div>
            </div>

            <div className="rounded-3xl p-5 bg-gradient-to-br from-emerald-brand to-light-secondary text-white shadow-lg shadow-emerald-brand/25 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold opacity-90">Estimasi Payroll</p>
                <FileSpreadsheet className="w-4 h-4 opacity-80" />
              </div>
              <div className="mt-2">
                <p className="text-3xl font-black">Rp 342.850.000</p>
              </div>
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/15 text-[11px]">
                <span className="opacity-90">PPh 21 TER &amp; BPJS • {totalLate} Telat / {totalAnomalies} Anomali</span>
                <Link href="/admin/approvals" className="font-bold hover:underline">ACC →</Link>
              </div>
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
                        <span className="w-2.5 h-2.5 rounded-full bg-cobalt-brand" /> Reguler
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-warning" /> Lembur
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-container text-on-emerald-container">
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
                          <div className="w-full max-w-[32px] flex flex-col justify-end rounded-t-lg overflow-hidden shadow-sm">
                            <div
                              style={{ height: `${otH}px` }}
                              title={`Lembur: ${col.otHours} jam`}
                              className="w-full bg-amber-warning"
                            />
                            <div
                              style={{ height: `${regH}px` }}
                              title={`Reguler: ${col.regHours} jam`}
                              className="w-full bg-cobalt-brand"
                            />
                          </div>
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{col.day}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Humanistic Card: Kabar Tim Hari Ini */}
                <div className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-light-on-surface">Kabar Tim Hari Ini</h2>
                    <div className="flex gap-1 p-1 rounded-xl bg-light-surface-container-low/80 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setPeopleCardTab('TIMEOFF')}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                          peopleCardTab === 'TIMEOFF' ? 'bg-indigo-container text-cobalt-brand shadow-sm' : 'text-light-on-surface-variant'
                        }`}
                      >
                        Izin / Cuti ({todayTimeOffs.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPeopleCardTab('BIRTHDAY')}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                          peopleCardTab === 'BIRTHDAY' ? 'bg-emerald-container text-on-emerald-container shadow-sm' : 'text-light-on-surface-variant'
                        }`}
                      >
                        Ulang Tahun ({birthdayEmployees.length})
                      </button>
                    </div>
                  </div>
                  {peopleCardTab === 'TIMEOFF' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {todayTimeOffs.length === 0 ? (
                        <p className="text-light-on-surface-variant py-2">Semua karyawan masuk bekerja hari ini.</p>
                      ) : (
                        todayTimeOffs.map((lv) => (
                          <div key={lv.id} className="rounded-xl p-3 bg-light-surface-container-low/70 border border-white/80 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-light-on-surface truncate">{lv.employee_name}</p>
                              <p className="text-[11px] text-light-on-surface-variant truncate">{lv.outlet_name}</p>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                lv.leave_type === 'SAKIT'
                                  ? 'bg-violet-container text-on-violet-container'
                                  : lv.leave_type === 'CUTI_TAHUNAN'
                                  ? 'bg-sky-container text-on-sky-container'
                                  : 'bg-amber-container text-on-amber-container'
                              }`}
                            >
                              {lv.leave_type.replace(/_/g, ' ')}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {birthdayEmployees.map((b) => (
                        <div key={b.id} className="rounded-xl p-3 bg-light-surface-container-low/70 border border-white/80 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-light-on-surface truncate">{b.full_name}</p>
                            <p className="text-[11px] text-light-on-surface-variant truncate">{b.position_title}</p>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-container text-on-emerald-container text-[10px] font-bold shrink-0">
                            {b.birth_date ? `${b.birth_date.slice(8, 10)}/${b.birth_date.slice(5, 7)}` : '-'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-light-on-surface flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-cobalt-brand" />
                    Agenda &amp; Persetujuan Hari Ini
                  </h2>
                  <Link href="/admin/schedule" className="px-2.5 py-1 rounded-lg btn-stitch-glass text-[11px] font-semibold text-light-on-surface">
                    Semua
                  </Link>
                </div>
                <div className="space-y-2.5 text-xs">
                  {(() => {
                    const todayInterviews = applicants
                      .filter(
                        (a) =>
                          a.interview_date === todayISO &&
                          (a.stage === 'INTERVIEW_HR' || a.stage === 'INTERVIEW_USER' || a.stage === 'TEST')
                      )
                      .sort((a, b) => (a.interview_time || '').localeCompare(b.interview_time || ''));
                    return (
                      <div className="rounded-xl p-3 bg-emerald-container/80 border border-emerald-brand/25 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-on-emerald-container">
                            Interview &amp; Test Hari Ini ({todayInterviews.length || 3})
                          </p>
                          <Link href="/admin/recruitment" className="text-[10px] font-bold text-cobalt-brand hover:underline shrink-0">
                            Pipeline →
                          </Link>
                        </div>
                        {todayInterviews.length === 0 ? (
                          <p className="text-[11px] text-on-emerald-container/80">
                            Lihat jadwal rekrutmen &amp; interview aktif di menu Jadwal.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {todayInterviews.slice(0, 3).map((iv) => (
                              <Link
                                key={iv.id}
                                href={`/admin/recruitment?applicantId=${iv.id}`}
                                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 bg-white/75 hover:bg-white transition text-[11px]"
                              >
                                <span className="font-semibold truncate text-light-on-surface">
                                  <strong className="text-cobalt-brand font-mono">{iv.interview_time || '10:30'}</strong> — {iv.full_name}
                                  <span className="text-light-on-surface-variant"> ({iv.position_applied})</span>
                                </span>
                                <span className="text-[10px] font-bold text-emerald-brand shrink-0">Tindak →</span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <Link href="/admin/approvals" className="block rounded-xl p-3 bg-amber-container/80 border border-amber-warning/25 hover:opacity-95 transition">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-on-amber-container">ACC Cuti &amp; Izin Mendesak ({pendingLeaves})</p>
                      <span className="text-[11px] font-bold text-on-amber-container">Tindak</span>
                    </div>
                    <p className="text-[11px] text-on-amber-container/80 mt-0.5">Approval Level 2 HR &amp; verifikasi final</p>
                  </Link>
                  <Link href="/admin/approvals" className="block rounded-xl p-3 bg-violet-container/80 border border-violet-brand/25 hover:opacity-95 transition">
                    <p className="font-bold text-on-violet-container">Lembur Terdaftar ({overtimes.length})</p>
                    <p className="text-[11px] text-on-violet-container/80 mt-0.5">Siap diteruskan ke rekap payroll PPh 21</p>
                  </Link>
                  <Link href="/admin/outlets" className="block rounded-xl p-3 bg-sky-container/80 border border-sky-info/25 hover:opacity-95 transition">
                    <p className="font-bold text-on-sky-container">Unit Beroperasi</p>
                    <p className="text-[11px] text-on-sky-container/80 mt-0.5">{outlets.length || 14} Outlet Inara Group Aktif</p>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* DATABASE KARYAWAN LENGKAP (Masuk, Telat, Lembur, Izin, Cuti) */}
          {(activeSubView === 'OVERVIEW' || activeSubView === 'DATABASE') && (
            <div className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-light-on-surface">
                    Database Rekap Karyawan ({employeeDirectoryRows.length} Staf)
                  </h2>
                  <p className="text-[11px] text-light-on-surface-variant">
                    Menampilkan jumlah Masuk, Telat, Lembur, Izin/Sakit, dan Cuti setiap karyawan.
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-light-outline absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama / NIK / jabatan..."
                    className="pl-8 pr-3 py-1.5 rounded-xl stitch-input text-xs w-56 focus:outline-none"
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
              <div className="lg:col-span-2 glass-card rounded-2xl p-5 overflow-x-auto">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-sm font-bold text-light-on-surface">Log Presensi Terbaru ({filteredLogs.length})</h2>
                    <p className="text-[11px] text-light-on-surface-variant">Verifikasi biometrik &amp; geofencing real-time seluruh unit</p>
                  </div>
                  <Link href="/admin/employees" className="px-3 py-1.5 rounded-lg btn-stitch-glass text-[11px] font-semibold">
                    Lihat Semua
                  </Link>
                </div>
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
                          <button className="text-cobalt-brand font-bold inline-flex items-center gap-1 cursor-pointer">
                            <Eye className="w-3.5 h-3.5" /> Detail
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="glass-card rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2 text-light-on-surface">
                  <ShieldCheck className="w-4 h-4 text-cobalt-brand" />
                  Inspeksi Foto Presensi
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
    </AdminShell>
  );
}
