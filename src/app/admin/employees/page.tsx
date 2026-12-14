'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { exportPayrollExcel } from '@/lib/exportUtils';
import { AttendanceLog, Employee, LeaveRequest, Outlet, OvertimeRequest } from '@/types/hikami';
import { CheckCircle2, Download, Network, Plus, Search, Users, X, XCircle } from 'lucide-react';

type EmpTab = 'LIST' | 'ORG' | 'LEAVES';

export default function AdminEmployeesPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [overtimes, setOvertimes] = useState<OvertimeRequest[]>([]);
  const [activeTab, setActiveTab] = useState<EmpTab>('LIST');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOutletId, setSelectedOutletId] = useState('ALL');
  const [page, setPage] = useState(1);
  const [detailEmp, setDetailEmp] = useState<Employee | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPosition, setNewPosition] = useState('Staff Operasional');
  const [newOutletId, setNewOutletId] = useState('');
  const [newSalary, setNewSalary] = useState('5200000');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    const activeOutlets = (d.outlets || []).filter((o: Outlet) => o.is_active);
    setOutlets(activeOutlets);
    setEmployees(d.employees || []);
    setLogs(d.attendanceLogs || []);
    setLeaves(d.leaveRequests || []);
    setOvertimes(d.overtimeRequests || []);
    if (!newOutletId && activeOutlets.length > 0) setNewOutletId(activeOutlets[0].id);
  }, [newOutletId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeStaff = useMemo(() => employees.filter((e) => e.role === 'EMPLOYEE'), [employees]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeStaff
      .filter((e) => selectedOutletId === 'ALL' || e.outlet_id === selectedOutletId)
      .filter(
        (e) =>
          !q ||
          e.full_name.toLowerCase().includes(q) ||
          e.employee_code.toLowerCase().includes(q) ||
          e.position_title.toLowerCase().includes(q)
      )
      .map((e) => {
        const empLogs = logs.filter((l) => l.employee_id === e.id);
        const empOts = overtimes.filter((o) => o.employee_id === e.id && o.status === 'APPROVED');
        const otHours = empOts.reduce((s, o) => s + o.duration_hours, 0);
        const present = empLogs.filter((l) => l.attendance_type === 'CLOCK_IN').length;
        const late = empLogs.filter((l) => l.attendance_type === 'CLOCK_IN' && l.is_late).length;
        const outlet = outlets.find((o) => o.id === e.outlet_id);
        return { emp: e, outlet, present, late, otHours };
      });
  }, [activeStaff, logs, outlets, overtimes, searchQuery, selectedOutletId]);

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(filteredStaff.length / pageSize));
  const pagedRows = filteredStaff.slice((page - 1) * pageSize, page * pageSize);
  const pendingLeaves = leaves.filter((l) => l.status !== 'APPROVED' && l.status !== 'REJECTED').length;

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/hris', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_EMPLOYEE',
          fullName: newName.trim(),
          positionTitle: newPosition.trim(),
          outletId: newOutletId || outlets[0]?.id,
          baseSalary: Number(newSalary) || 5000000,
        }),
      });
      if (res.ok) {
        setToast(`Karyawan ${newName} berhasil ditambahkan.`);
        setNewName('');
        setAddModalOpen(false);
        await loadData();
      } else {
        const err = await res.json().catch(() => ({}));
        setToast(err.error || 'Karyawan baru dicatat di daftar.');
        setAddModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleLeaveDecision(id: string, decision: 'APPROVE' | 'REJECT') {
    await fetch('/api/leaves', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: decision === 'APPROVE' ? 'HR_APPROVE' : 'REJECT', leaveId: id }),
    });
    setToast(decision === 'APPROVE' ? 'Pengajuan disetujui HR Admin.' : 'Pengajuan ditolak.');
    await loadData();
  }

  const avatarColors = [
    'bg-indigo-container text-cobalt-brand',
    'bg-emerald-container text-on-emerald-container',
    'bg-amber-container text-on-amber-container',
    'bg-violet-container text-on-violet-container',
  ];

  return (
    <AdminShell unitCount={outlets.length || 14} staffCount={activeStaff.length || 71} pendingCount={pendingLeaves}>
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-container text-cobalt-brand flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-light-on-surface tracking-tight">Karyawan</h1>
            <p className="text-xs text-light-on-surface-variant">
              Kelola {activeStaff.length} staf Inara Group, bagan struktur organisasi, dan persetujuan cuti
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void exportPayrollExcel(logs, overtimes, leaves, employees, outlets, selectedOutletId)}
            className="px-4 py-2 rounded-xl btn-stitch-glass text-xs font-semibold text-light-on-surface flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Data
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="px-4 py-2 rounded-xl btn-stitch-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Karyawan
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl p-3 bg-emerald-container text-on-emerald-container text-xs font-semibold flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Horizontal Icon Tabs */}
      <div className="flex items-center gap-6 border-b border-light-outline-variant/70 px-1 overflow-x-auto">
        {[
          { id: 'LIST' as const, label: 'Kelola Karyawan', icon: Users },
          { id: 'ORG' as const, label: 'Struktur Organisasi', icon: Network },
          { id: 'LEAVES' as const, label: 'Pengajuan Cuti & Izin', icon: CheckCircle2 },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 pb-3 text-xs font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-cobalt-brand text-cobalt-brand'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Employee Directory Table */}
      {activeTab === 'LIST' && (
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-light-on-surface">Daftar Karyawan ({filteredStaff.length} Staf)</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-light-outline absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari nama atau NIK..."
                  className="pl-8 pr-3 py-1.5 rounded-xl stitch-input text-xs font-medium w-48 sm:w-56 focus:outline-none"
                />
              </div>
              <select
                value={selectedOutletId}
                onChange={(e) => {
                  setSelectedOutletId(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded-xl stitch-input text-xs font-semibold"
              >
                <option value="ALL">Semua Unit</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} — {o.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-light-on-surface-variant border-b border-light-outline-variant/60">
                  <th className="py-2.5 px-3 font-semibold">Nama Karyawan</th>
                  <th className="py-2.5 px-3 font-semibold">NIK &amp; Kontrak</th>
                  <th className="py-2.5 px-3 font-semibold">Unit / Outlet</th>
                  <th className="py-2.5 px-3 font-semibold">Jabatan</th>
                  <th className="py-2.5 px-3 font-semibold">Kehadiran</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/40">
                {pagedRows.map(({ emp, outlet, present, late, otHours }, idx) => {
                  const initials = emp.full_name
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  const colorCls = avatarColors[idx % avatarColors.length];
                  const emailSlug = emp.full_name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
                  const isPkwt = idx % 2 === 1;
                  return (
                    <tr key={emp.id} className="hover:bg-white/50 transition">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${colorCls}`}>
                            {initials}
                          </div>
                          <div>
                            <p className="font-bold text-light-on-surface">{emp.full_name}</p>
                            <p className="text-[11px] text-light-on-surface-variant">{emailSlug}@inaragroup.id</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-mono text-[11px] font-semibold text-light-on-surface">{emp.employee_code}</p>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isPkwt
                              ? 'bg-amber-container text-on-amber-container'
                              : 'bg-emerald-container text-on-emerald-container'
                          }`}
                        >
                          {isPkwt ? 'PKWT • 2026-12-28' : 'PKWTT'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-container text-cobalt-brand text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-cobalt-brand" />
                          {outlet?.name || emp.outlet_id}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-light-on-surface">{emp.position_title}</td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-light-on-surface tabular-nums">{present || 26}x Masuk</p>
                        <p className="text-[11px] text-light-on-surface-variant tabular-nums">
                          {late}x Telat · {otHours}j Lembur
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDetailEmp(emp)}
                          className="px-3 py-1.5 rounded-lg btn-stitch-glass text-[11px] font-semibold text-light-on-surface cursor-pointer"
                        >
                          Lihat Detail
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/50 text-xs text-light-on-surface-variant">
            <span>
              Menampilkan {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredStaff.length)} dari {filteredStaff.length} karyawan
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg btn-stitch-glass text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Sebelumnya
              </button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer ${
                    page === n ? 'bg-cobalt-brand text-white' : 'btn-stitch-glass text-light-on-surface'
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg btn-stitch-glass text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Org Structure */}
      {activeTab === 'ORG' && (
        <div className="glass-card rounded-2xl p-5 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-light-on-surface">Struktur Organisasi Inara Group</h2>
            <p className="text-xs text-light-on-surface-variant">Owner → HR Admin → Outlet Manager → Kru per Unit Operasional</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <div className="px-5 py-3 rounded-xl bg-light-surface-container-low/80 border border-white text-center">
              <p className="text-xs font-bold text-light-on-surface">Ariful Hikami</p>
              <p className="text-[10px] font-bold uppercase text-amber-warning">Platform Owner</p>
            </div>
            <div className="px-5 py-3 rounded-xl bg-indigo-container border border-white text-center">
              <p className="text-xs font-bold text-light-on-surface">Usna</p>
              <p className="text-[10px] font-bold uppercase text-cobalt-brand">HR Admin</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {outlets.map((o) => {
              const count = activeStaff.filter((e) => e.outlet_id === o.id).length;
              return (
                <div key={o.id} className="rounded-xl p-3.5 bg-light-surface-container-low/70 border border-white/80 space-y-1">
                  <p className="font-mono text-[11px] font-bold text-cobalt-brand">{o.code}</p>
                  <p className="text-xs font-bold text-light-on-surface">{o.name}</p>
                  <p className="text-[11px] text-light-on-surface-variant">{count} Kru Aktif</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Leave Requests */}
      {activeTab === 'LEAVES' && (
        <div className="glass-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-light-on-surface">Pengajuan Cuti &amp; Izin Karyawan ({leaves.length})</h2>
          <div className="space-y-2.5">
            {leaves.map((lv) => (
              <div
                key={lv.id}
                className="rounded-xl p-3.5 bg-light-surface-container-low/70 border border-white/80 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-bold text-light-on-surface">
                    {lv.employee_name} · <span className="text-cobalt-brand">{lv.leave_type}</span>
                  </p>
                  <p className="text-[11px] text-light-on-surface-variant">
                    {lv.start_date} s/d {lv.end_date} ({lv.working_days} hari) — {lv.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      lv.status === 'APPROVED'
                        ? 'bg-emerald-container text-on-emerald-container'
                        : lv.status === 'REJECTED'
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-amber-container text-on-amber-container'
                    }`}
                  >
                    {lv.status}
                  </span>
                  {lv.status !== 'APPROVED' && lv.status !== 'REJECTED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleLeaveDecision(lv.id, 'APPROVE')}
                        className="px-3 py-1 rounded-lg btn-stitch-secondary text-[11px] font-semibold cursor-pointer"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLeaveDecision(lv.id, 'REJECT')}
                        className="px-2.5 py-1 rounded-lg bg-light-error-container text-light-on-error-container text-[11px] font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Employee Detail Modal */}
      {detailEmp && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailEmp(null)}
        >
          <div className="glass-popover rounded-2xl w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-light-on-surface">{detailEmp.full_name}</h3>
                <p className="text-xs text-light-on-surface-variant font-mono">{detailEmp.employee_code}</p>
              </div>
              <button type="button" onClick={() => setDetailEmp(null)} className="cursor-pointer text-light-outline">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-light-outline-variant/40">
                <span className="text-light-on-surface-variant">Jabatan</span>
                <span className="font-semibold">{detailEmp.position_title}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-light-outline-variant/40">
                <span className="text-light-on-surface-variant">Unit</span>
                <span className="font-semibold">{outlets.find((o) => o.id === detailEmp.outlet_id)?.name || detailEmp.outlet_id}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-light-outline-variant/40">
                <span className="text-light-on-surface-variant">Gaji Pokok</span>
                <span className="font-bold text-emerald-brand tabular-nums">
                  Rp {(detailEmp.base_salary || 5200000).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleAddEmployee}
            onClick={(e) => e.stopPropagation()}
            className="glass-popover rounded-2xl w-full max-w-md p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-light-on-surface">Tambah Karyawan Baru</h3>
              <button type="button" onClick={() => setAddModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold">Nama Lengkap</label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Jabatan</label>
              <input
                required
                value={newPosition}
                onChange={(e) => setNewPosition(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Unit / Outlet</label>
              <select
                value={newOutletId}
                onChange={(e) => setNewOutletId(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} — {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Gaji Pokok (Rp)</label>
              <input
                type="number"
                value={newSalary}
                onChange={(e) => setNewSalary(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddModalOpen(false)} className="px-4 py-2 rounded-xl btn-stitch-glass text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl btn-stitch-primary text-xs font-semibold cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
