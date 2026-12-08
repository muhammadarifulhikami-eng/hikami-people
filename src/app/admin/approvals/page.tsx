'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PortalNavbar } from '@/components/PortalNavbar';
import { AdminSidebar } from '@/components/AdminSidebar';
import { exportAttendancePdf, exportPayrollExcel } from '@/lib/exportUtils';
import {
  AttendanceLog,
  Company,
  DeviceResetRequest,
  Employee,
  LeaveRequest,
  OvertimeRequest,
  PhotoStoragePolicy,
  ProfileChangeRequest,
  SecurityAuditLog,
} from '@/types/hikami';
import {
  Check,
  Download,
  FileSpreadsheet,
  Shield,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';

export default function HrApprovalsPage() {
  const [company, setCompany] = useState<Company | null>(null);
  const [outlets, setOutlets] = useState<{ id: string; code: string; name: string; is_active: boolean }[]>([]);
  const [exportScope, setExportScope] = useState<string>('ALL');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [overtimes, setOvertimes] = useState<OvertimeRequest[]>([]);
  const [deviceResets, setDeviceResets] = useState<DeviceResetRequest[]>([]);
  const [profileChanges, setProfileChanges] = useState<ProfileChangeRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLog[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    setCompany((d.companies || [])[0] || null);
    setOutlets((d.outlets || []).filter((o: { is_active: boolean }) => o.is_active));
    setEmployees(d.employees || []);
    setLogs(d.attendanceLogs || []);
    setLeaves(d.leaveRequests || []);
    setOvertimes(d.overtimeRequests || []);
    setDeviceResets(d.deviceResets || []);
    setProfileChanges(d.profileChanges || []);
    setAuditLogs(d.auditLogs || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function approveLeaveHr(id: string, action: 'APPROVE' | 'REJECT') {
    await fetch('/api/leaves', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, actorRole: 'HR_ADMIN' }),
    });
    await loadData();
    notify(action === 'APPROVE' ? 'Cuti disetujui FINAL & kuota otomatis dipotong.' : 'Cuti ditolak.');
  }

  async function approveOvertimeHr(id: string, action: 'APPROVE' | 'REJECT') {
    await fetch('/api/overtime', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, actorRole: 'HR_ADMIN' }),
    });
    await loadData();
    notify('Status lembur Level 2 diperbarui.');
  }

  async function reviewDeviceReset(id: string, action: 'APPROVE' | 'REJECT') {
    if (action === 'APPROVE' && typeof window !== 'undefined') {
      const ok = window.confirm('Konfirmasi: Reset Device Binding perangkat karyawan ini? Karyawan harus melakukan binding ulang saat login berikutnya.');
      if (!ok) return;
    }
    await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'REVIEW_DEVICE_RESET', id, action }),
    });
    await loadData();
    notify('Device Binding berhasil direset dalam 1 klik.');
  }

  async function reviewEmployee(employeeId: string, action: 'ACTIVE' | 'REJECTED') {
    await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'REVIEW_EMPLOYEE_ACCOUNT', employeeId, action }),
    });
    await loadData();
    notify('Status akun karyawan diperbarui.');
  }

  async function reviewProfileChange(id: string, action: 'APPROVE' | 'REJECT') {
    await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'REVIEW_PROFILE_UPDATE', id, action }),
    });
    await loadData();
    notify(action === 'APPROVE' ? 'Data & foto wajah karyawan disetujui & diterapkan.' : 'Perubahan profil ditolak.');
  }

  async function changePhotoPolicy(policy: PhotoStoragePolicy) {
    if (!company) return;
    await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'UPDATE_PHOTO_POLICY', companyId: company.id, policy }),
    });
    await loadData();
    notify(`Kebijakan foto diubah ke ${policy}.`);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PortalNavbar hideDesktopNav subtitle="Portal 3: E-Approval Level 2, Payroll Export & Keamanan" />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-5 flex flex-col lg:flex-row gap-5">
        <AdminSidebar />
        <main className="flex-1 min-w-0 space-y-6">
        {/* Payroll Export Header */}
        <div className="liquid-glass rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-extrabold">E-Approval Level 2 &amp; Rekap Payroll</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Persetujuan akhir Cuti &amp; Lembur, Reset Device Binding 1-klik, dan ekspor data siap payroll.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={exportScope}
              onChange={(e) => setExportScope(e.target.value)}
              className="px-3 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-bold"
            >
              <option value="ALL">Semua Unit / Keseluruhan</option>
              <option value="GROUP_HO">Khusus Kantor &amp; HO</option>
              <option value="GROUP_OUTLET">Khusus Semua Outlet F&amp;B</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} — {o.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => void exportPayrollExcel(logs, overtimes, leaves, employees, outlets as never, exportScope)}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#38BDF8] text-[#0A1628] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Ekspor Excel Payroll (.xlsx)
            </button>
            <button
              onClick={() => exportAttendancePdf(logs)}
              className="px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#38BDF8]" />
              Ekspor Laporan PDF
            </button>
          </div>
        </div>

        {toast && (
          <div className="rounded-2xl p-3 bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] text-xs font-bold">
            {toast}
          </div>
        )}

        {/* Level 2 Approvals */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="liquid-glass rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Persetujuan Akhir Cuti (Level 2 HR)</h2>
            {leaves.filter((l) => l.status === 'PENDING_HR').length === 0 ? (
              <p className="text-xs text-slate-500">Tidak ada cuti menunggu ACC HR.</p>
            ) : (
              leaves
                .filter((l) => l.status === 'PENDING_HR')
                .map((lv) => (
                  <div key={lv.id} className="liquid-glass-subtle rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold">
                        <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1.5 animate-pulse align-middle" title="Menunggu persetujuan" />{lv.employee_name} ({lv.working_days} hari kerja)
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {lv.start_date} s/d {lv.end_date} • {lv.reason}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => approveLeaveHr(lv.id, 'APPROVE')}
                        className="px-3 py-1.5 rounded-xl bg-[#10B981] text-[#0A1628] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> ACC Final
                      </button>
                      <button
                        onClick={() => approveLeaveHr(lv.id, 'REJECT')}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-400 font-bold cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
            )}

            <h2 className="text-sm font-bold pt-3 border-t border-white/10">Persetujuan Akhir Lembur (Level 2 HR)</h2>
            {overtimes.filter((o) => o.status === 'PENDING_HR').map((ot) => (
              <div key={ot.id} className="liquid-glass-subtle rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold">
                    {ot.employee_name} • {ot.duration_hours} jam
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {ot.overtime_date} ({ot.start_time}–{ot.end_time})
                  </p>
                </div>
                <button
                  onClick={() => approveOvertimeHr(ot.id, 'APPROVE')}
                  className="px-3 py-1.5 rounded-xl bg-[#38BDF8] text-[#0A1628] font-bold cursor-pointer"
                >
                  ACC Payroll
                </button>
              </div>
            ))}
          </div>

          {/* Security Governance: Device Reset & Pending Accounts & Photo Policy */}
          <div className="liquid-glass rounded-3xl p-5 space-y-4">
            <div className="space-y-2">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-amber-400" />
                Reset Device Binding (1-Klik)
              </h2>
              {deviceResets.filter((d) => d.status === 'PENDING').map((d) => (
                <div key={d.id} className="liquid-glass-subtle rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold">
                      <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1.5 animate-pulse align-middle" title="Menunggu persetujuan" />{d.employee_name} ({d.employee_code})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">{d.reason}</p>
                  </div>
                  <button
                    onClick={() => reviewDeviceReset(d.id, 'APPROVE')}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#0A1628] font-bold cursor-pointer"
                  >
                    Reset 1-Klik
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#38BDF8]" />
                ACC Perubahan Data &amp; Foto Wajah
              </h2>
              {profileChanges.filter((p) => p.status === 'PENDING').length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">Belum ada pengajuan ubah profil/foto.</p>
              ) : (
                profileChanges
                  .filter((p) => p.status === 'PENDING')
                  .map((p) => (
                    <div key={p.id} className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5">
                        {p.requested_face_photo_url && (
                          <img
                            src={p.requested_face_photo_url}
                            alt="Foto Baru"
                            className="w-10 h-12 rounded-xl object-cover border border-[#38BDF8]"
                          />
                        )}
                        <div>
                          <p className="font-bold">
                            {p.requested_full_name} ({p.employee_code})
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            {p.requested_position_title} • {p.requested_phone}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => reviewProfileChange(p.id, 'APPROVE')}
                          className="px-2.5 py-1.5 rounded-xl bg-[#10B981] text-[#0A1628] font-bold cursor-pointer"
                        >
                          ACC
                        </button>
                        <button
                          onClick={() => reviewProfileChange(p.id, 'REJECT')}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 text-rose-400 font-bold cursor-pointer"
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#10B981]" />
                ACC Akun Baru (Join Code)
              </h2>
              {employees.filter((e) => e.account_status === 'PENDING').map((emp) => (
                <div key={emp.id} className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">
                      {emp.full_name} ({emp.employee_code})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">{emp.position_title}</p>
                  </div>
                  <button
                    onClick={() => reviewEmployee(emp.id, 'ACTIVE')}
                    className="px-3 py-1.5 rounded-xl bg-[#10B981] text-[#0A1628] font-bold cursor-pointer"
                  >
                    Aktifkan
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#38BDF8]" />
                Kebijakan Storage Foto Watermark
              </h2>
              <div className="grid grid-cols-3 gap-1.5">
                {(['STORE_ALL_RETENTION', 'ANOMALY_ONLY', 'VERIFY_AND_DISCARD'] as const).map((pol) => (
                  <button
                    key={pol}
                    onClick={() => changePhotoPolicy(pol)}
                    className={`p-2 rounded-xl text-[10px] font-bold cursor-pointer ${
                      company?.photo_storage_policy === pol
                        ? 'bg-[#38BDF8] text-[#0A1628]'
                        : 'liquid-glass-subtle'
                    }`}
                  >
                    {pol.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Security Audit Logs */}
        <div className="liquid-glass rounded-3xl p-5 space-y-3">
          <h2 className="text-sm font-bold">Audit Log Keamanan &amp; Anomali</h2>
          <div className="space-y-2">
            {auditLogs.slice(0, 8).map((a) => (
              <div key={a.id} className="liquid-glass-subtle rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-[#38BDF8]">{a.event_type}</span> — {a.description}
                </div>
                <span className="text-[10px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {new Date(a.created_at).toLocaleString('id-ID')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>
      </div>
    </div>
  );
}
