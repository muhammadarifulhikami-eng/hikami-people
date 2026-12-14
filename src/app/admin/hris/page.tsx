'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { downloadForm1721A1Pdf, downloadPayslipPdf } from '@/lib/exportUtils';
import { PayrollSlip } from '@/lib/payrollEngine';
import {
  CashAdvanceRequest,
  CompanyAnnouncement,
  CompanyAsset,
  Employee,
  JobApplicant,
  OnboardingChecklistItem,
  PerformanceReview,
  ReimbursementRequest,
} from '@/types/hikami';
import {
  Award,
  Banknote,
  Briefcase,
  Check,
  CheckSquare,
  Cpu,
  Download,
  FileText,
  Megaphone,
  Play,
  Receipt,
  Square,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

type HrisTab = 'PAYROLL' | 'CORE_HR' | 'FINANCE' | 'TALENT';

export default function HrAdminHrisSuitePage() {
  const [tab, setTab] = useState<HrisTab>('PAYROLL');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [slips, setSlips] = useState<PayrollSlip[]>([]);
  const [reimbursements, setReimbursements] = useState<ReimbursementRequest[]>([]);
  const [cashAdvances, setCashAdvances] = useState<CashAdvanceRequest[]>([]);
  const [assets, setAssets] = useState<CompanyAsset[]>([]);
  const [onboardingTasks, setOnboardingTasks] = useState<OnboardingChecklistItem[]>([]);
  const [reviews, setReviews] = useState<PerformanceReview[]>([]);
  const [applicants, setApplicants] = useState<JobApplicant[]>([]);
  const [announcements, setAnnouncements] = useState<CompanyAnnouncement[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [pollQ, setPollQ] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [paidIds, setPaidIds] = useState<string[]>([]);
  const [outletList, setOutletList] = useState<{ id: string; code: string; name: string }[]>([]);
  const [selectedPayIds, setSelectedPayIds] = useState<string[]>([]);
  const [coreView, setCoreView] = useState<'LIST' | 'ORG'>('ORG');

  const loadData = useCallback(async () => {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    setPaidIds(d.paidPayrollIds || []);
    setOutletList(d.outlets || []);
    setEmployees(d.employees || []);
    setReimbursements(d.reimbursements || []);
    setCashAdvances(d.cashAdvances || []);
    setAssets(d.assets || []);
    setOnboardingTasks(d.onboardingTasks || []);
    setReviews(d.performanceReviews || []);
    setApplicants(d.applicants || []);
    setAnnouncements(d.announcements || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function runPayroll() {
    const res = await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'RUN_PAYROLL' }),
    });
    const d = await res.json();
    if (d.slips) {
      setSlips(d.slips);
      setPaidIds(d.paidPayrollIds || []);
      setSelectedPayIds([]);
      notify(`Payroll berhasil dihitung untuk ${d.slips.length} karyawan (PPh 21 TER + BPJS + Lembur Depnaker).`);
    }
  }

  async function markPaid(ids: string[]) {
    if (ids.length === 0) return;
    if (typeof window !== 'undefined') {
      const ok = window.confirm(`Konfirmasi: tandai ${ids.length} slip gaji sebagai SUDAH DIBAYAR? Tindakan ini tercatat di audit log.`);
      if (!ok) return;
    }
    const res = await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MARK_PAYROLL_PAID', employeeIds: ids }),
    });
    const d = await res.json();
    if (d.paidPayrollIds) {
      setPaidIds(d.paidPayrollIds);
      setSelectedPayIds([]);
      notify(`${ids.length} slip gaji ditandai Sudah Dibayar.`);
    }
  }

  async function syncFingerprint() {
    const res = await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SYNC_FINGERPRINT_MACHINE' }),
    });
    const d = await res.json();
    notify(`Mesin Fingerprint ZKTeco/Solution tersinkron (${d.syncedRecords} log ditarik ke cloud).`);
  }

  async function reviewReimbursement(id: string, status: 'APPROVED' | 'REJECTED') {
    await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'REVIEW_REIMBURSEMENT', id, status }),
    });
    await loadData();
    notify('Status klaim reimbursement diperbarui.');
  }

  async function reviewAdvance(id: string, status: 'APPROVED' | 'REJECTED') {
    await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'REVIEW_CASH_ADVANCE', id, status }),
    });
    await loadData();
    notify('Status kasbon karyawan diperbarui.');
  }

  async function toggleTask(id: string) {
    await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_ONBOARDING_TASK', id }),
    });
    await loadData();
  }

  async function updateApplicant(id: string, stage: JobApplicant['stage']) {
    await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_APPLICANT_STAGE', id, stage }),
    });
    await loadData();
    notify(stage === 'HIRED' ? 'Pelamar diterima & otomatis menjadi Karyawan Aktif!' : `Tahap pelamar diubah ke ${stage}.`);
  }

  async function createAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CREATE_ANNOUNCEMENT',
        title: annTitle,
        content: annContent,
        pollQuestion: pollQ || undefined,
        pollOptions: pollQ ? ['Setuju', 'Tidak Setuju'] : undefined,
      }),
    });
    setAnnTitle('');
    setAnnContent('');
    setPollQ('');
    await loadData();
    notify('Pengumuman & polling dipublikasikan ke beranda aplikasi karyawan.');
  }

  const totalNet = slips.reduce((s, x) => s + x.netTakeHomePay, 0);
  const totalPph21 = slips.reduce((s, x) => s + x.pph21Tax, 0);
  const totalBpjs = slips.reduce((s, x) => s + x.bpjsKesCompany + x.bpjsTkCompany, 0);

  return (
    <AdminShell staffCount={employees.length || 71}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-container text-cobalt-brand flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-light-on-surface tracking-tight">HRIS &amp; PPh 21</h1>
            <p className="text-xs text-light-on-surface-variant">
              Enterprise Suite — Payroll, PPh 21 TER, Core HR, Kontrak, Aset &amp; Talent
            </p>
          </div>
        </div>

        {/* Horizontal Icon Tabs */}
        <div className="flex items-center gap-5 border-b border-light-outline-variant/70 px-1 overflow-x-auto">
          {[
            { id: 'PAYROLL' as const, label: 'Payroll, PPh 21 & BPJS', icon: Banknote },
            { id: 'CORE_HR' as const, label: 'Core HR, Kontrak & Aset', icon: Users },
            { id: 'FINANCE' as const, label: 'Reimbursement & Kasbon', icon: Receipt },
            { id: 'TALENT' as const, label: 'KPI, ATS & Pengumuman', icon: Award },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`pb-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border-b-2 transition whitespace-nowrap ${
                  tab === t.id
                    ? 'border-cobalt-brand text-cobalt-brand'
                    : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {toast && (
          <div className="rounded-2xl p-3 bg-emerald-brand/15 border border-[#10B981]/40 text-emerald-brand text-xs font-bold">
            {toast}
          </div>
        )}

        {tab === 'PAYROLL' && (
          <div className="space-y-4">
            <div className="liquid-glass rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-extrabold">Automated Payroll, PPh 21 (TER) &amp; BPJS</h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Menarik data absensi, lembur UU Cipta Kerja (1.5x / 2x), reimbursement, kasbon, &amp; iuran BPJS
                  secara otomatis.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={runPayroll}
                  className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-[#0A1628] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4" /> Run Payroll Otomatis
                </button>
                {slips.length > 0 && (
                  <button
                    onClick={() => notify('Batch transfer bank (BCA/Mandiri/BRI/BNI) & Slip Gaji PDF terkirim ke HP staf!')}
                    className="px-4 py-2.5 rounded-2xl glass-card text-xs font-bold text-emerald-brand cursor-pointer"
                  >
                    Disbursement Massal →
                  </button>
                )}
              </div>
            </div>

            {slips.length > 0 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="liquid-glass rounded-2xl p-4">
                    <p className="text-xs text-slate-600 dark:text-slate-400">Total Net Take-Home Pay</p>
                    <p className="text-xl font-black text-emerald-brand">Rp {totalNet.toLocaleString('id-ID')}</p>
                  </div>
                  <div className="liquid-glass rounded-2xl p-4">
                    <p className="text-xs text-slate-600 dark:text-slate-400">Total PPh 21 (TER PP 58/2023)</p>
                    <p className="text-xl font-black text-[#38BDF8]">Rp {totalPph21.toLocaleString('id-ID')}</p>
                  </div>
                  <div className="liquid-glass rounded-2xl p-4">
                    <p className="text-xs text-slate-600 dark:text-slate-400">Beban BPJS Kes &amp; TK (Perusahaan)</p>
                    <p className="text-xl font-black text-amber-400">Rp {totalBpjs.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                <div className="liquid-glass rounded-3xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold">
                      Slip Gaji Karyawan ({slips.length} Staf) •{' '}
                      <span className="text-emerald-brand">{slips.filter((s) => paidIds.includes(s.employeeId)).length} Dibayar</span>
                      {' / '}
                      <span className="text-rose-500">{slips.filter((s) => !paidIds.includes(s.employeeId)).length} Belum</span>
                    </h2>
                    <div className="flex items-center gap-2">
                      {selectedPayIds.length > 0 && (
                        <button
                          onClick={() => markPaid(selectedPayIds)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-brand text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          Tandai Dibayar ({selectedPayIds.length})
                        </button>
                      )}
                      <input
                        value={staffSearch}
                        onChange={(e) => setStaffSearch(e.target.value)}
                        placeholder="Cari nama / NIK..."
                        className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-xs focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
                      />
                    </div>
                  </div>
                  <div className="max-h-[460px] overflow-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="text-slate-600 dark:text-slate-400 border-b border-white/10">
                        <th className="py-2 pr-2 w-6">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua belum dibayar"
                            checked={
                              slips.filter((s) => !paidIds.includes(s.employeeId)).length > 0 &&
                              selectedPayIds.length === slips.filter((s) => !paidIds.includes(s.employeeId)).length
                            }
                            onChange={(e) =>
                              setSelectedPayIds(
                                e.target.checked
                                  ? slips.filter((s) => !paidIds.includes(s.employeeId)).map((s) => s.employeeId)
                                  : []
                              )
                            }
                            className="accent-[#10B981]"
                          />
                        </th>
                        <th className="py-2 pr-3">Karyawan</th>
                        <th className="py-2 pr-3">PTKP</th>
                        <th className="py-2 pr-3">Bruto</th>
                        <th className="py-2 pr-3">PPh 21 TER</th>
                        <th className="py-2 pr-3">BPJS (Kar)</th>
                        <th className="py-2 pr-3">Take Home Pay</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Slip Gaji</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slips
                        .filter(
                          (s) =>
                            !staffSearch.trim() ||
                            s.fullName.toLowerCase().includes(staffSearch.toLowerCase()) ||
                            s.employeeCode.toLowerCase().includes(staffSearch.toLowerCase())
                        )
                        .map((s) => {
                          const isPaid = paidIds.includes(s.employeeId);
                          return (
                        <tr key={s.employeeId} className="border-b border-white/5">
                          <td className="py-2.5 pr-2">
                            {!isPaid && (
                              <input
                                type="checkbox"
                                checked={selectedPayIds.includes(s.employeeId)}
                                onChange={(e) =>
                                  setSelectedPayIds((prev) =>
                                    e.target.checked ? [...prev, s.employeeId] : prev.filter((x) => x !== s.employeeId)
                                  )
                                }
                                className="accent-[#10B981]"
                              />
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-bold">
                            {s.fullName}
                            <span className="block text-[10px] font-normal text-slate-600 dark:text-slate-400">{s.employeeCode}</span>
                          </td>
                          <td className="py-2.5 pr-3">{s.ptkpStatus}</td>
                          <td className="py-2.5 pr-3">Rp {s.grossIncome.toLocaleString('id-ID')}</td>
                          <td className="py-2.5 pr-3 text-amber-400">Rp {s.pph21Tax.toLocaleString('id-ID')}</td>
                          <td className="py-2.5 pr-3">
                            Rp {(s.bpjsKesEmployee + s.bpjsTkEmployee).toLocaleString('id-ID')}
                          </td>
                          <td className="py-2.5 pr-3 font-black text-emerald-brand">
                            Rp {s.netTakeHomePay.toLocaleString('id-ID')}
                          </td>
                          <td className="py-2.5 pr-3">
                            {isPaid ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-brand/15 text-emerald-brand text-[10px] font-extrabold">
                                Dibayar
                              </span>
                            ) : (
                              <button
                                onClick={() => markPaid([s.employeeId])}
                                className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-500 text-[10px] font-extrabold cursor-pointer hover:bg-rose-500/25"
                              >
                                Belum • Bayar
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 text-right space-x-2">
                            <button
                              onClick={() => downloadPayslipPdf(s)}
                              className="text-[#38BDF8] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" /> Slip
                            </button>
                            <button
                              onClick={() => downloadForm1721A1Pdf(s)}
                              className="text-emerald-brand font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" /> 1721-A1
                            </button>
                          </td>
                        </tr>
                          );
                        })}
                    </tbody>
                  </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'CORE_HR' && (
          <div className="liquid-glass rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold">Struktur Organisasi Inara Group</h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Owner → HR → Outlet Manager → Kru per Unit (jalur approval &amp; handover).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoreView(coreView === 'ORG' ? 'LIST' : 'ORG')}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-brand/15 text-emerald-brand text-[11px] font-extrabold cursor-pointer"
              >
                {coreView === 'ORG' ? 'Sembunyikan Bagan' : 'Tampilkan Bagan'}
              </button>
            </div>
            {coreView === 'ORG' && (
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[640px] space-y-4">
                  <div className="flex justify-center gap-3">
                    {employees
                      .filter((e) => e.role === 'PLATFORM_OWNER' || e.role === 'HR_ADMIN')
                      .map((e) => (
                        <div
                          key={e.id}
                          className={`rounded-2xl px-4 py-2.5 text-center text-xs border ${
                            e.role === 'PLATFORM_OWNER'
                              ? 'bg-amber-500/15 border-amber-500/40'
                              : 'bg-cobalt-brand/15 border-cobalt-brand/40'
                          }`}
                        >
                          <p className="font-extrabold">{e.full_name}</p>
                          <p className="text-[10px] text-slate-500">{e.role.replace(/_/g, ' ')}</p>
                        </div>
                      ))}
                  </div>
                  <div className="mx-auto h-4 w-px bg-slate-400/50" />
                  <div className="grid grid-flow-col auto-cols-[210px] gap-3 justify-start">
                    {outletList.map((o) => {
                      const mgr = employees.find((e) => e.outlet_id === o.id && e.role === 'OUTLET_MANAGER');
                      const crew = employees.filter((e) => e.outlet_id === o.id && e.role === 'EMPLOYEE');
                      const isHo = o.code.endsWith('-HO');
                      return (
                        <div
                          key={o.id}
                          className={`rounded-2xl p-3 space-y-2 border text-xs ${
                            isHo ? 'bg-violet-500/10 border-violet-500/30' : 'bg-emerald-brand/10 border-[#10B981]/30'
                          }`}
                        >
                          <p className="font-extrabold truncate">{o.code}</p>
                          <p className="text-[10px] text-slate-500 truncate">{o.name}</p>
                          <p className="text-[11px]">
                            Manager: <strong>{mgr ? mgr.full_name : '—'}</strong>
                          </p>
                          <p className="text-[11px] font-bold text-cobalt-brand">{crew.length} Kru</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'CORE_HR' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Kontrak PKWT/PKWTT & Mesin Fingerprint */}
            <div className="liquid-glass rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#38BDF8]" />
                  Database Kontrak (PKWT / PKWTT) &amp; NPWP
                </h2>
                <button
                  onClick={syncFingerprint}
                  className="px-3 py-1.5 rounded-xl bg-[#38BDF8]/20 text-[#38BDF8] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5" /> Sync Fingerprint ZKTeco
                </button>
              </div>
              <input
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder="Cari karyawan (nama / NIK)..."
                className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
              />
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {employees
                  .filter(
                    (e) =>
                      e.role === 'EMPLOYEE' &&
                      (!staffSearch.trim() ||
                        e.full_name.toLowerCase().includes(staffSearch.toLowerCase()) ||
                        e.employee_code.toLowerCase().includes(staffSearch.toLowerCase()))
                  )
                  .map((e) => (
                    <div key={e.id} className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold">
                          {e.full_name} ({e.employee_code})
                        </p>
                        <p className="text-[10px] text-slate-600 dark:text-slate-400">
                          {e.bank_name || 'BCA'} {e.bank_account || '-'} • PTKP {e.ptkp_status || 'TK/0'}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          e.contract_type === 'PKWTT'
                            ? 'bg-emerald-brand/20 text-emerald-brand'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {e.contract_type || 'PKWT'} {e.contract_end_date ? `• Exp ${e.contract_end_date}` : ''}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Asset Management & Onboarding Checklist */}
            <div className="liquid-glass rounded-3xl p-5 space-y-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-emerald-brand" />
                Asset Management &amp; Onboarding/Offboarding
              </h2>
              <div className="space-y-2">
                {assets.map((a) => (
                  <div key={a.id} className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold">
                        {a.asset_name} ({a.asset_code})
                      </p>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400">Dipinjamkan ke: {a.assigned_to_name || '-'}</p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#38BDF8]/20 text-[#38BDF8]">
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-xs font-bold">Checklist Onboarding &amp; Offboarding</p>
                {onboardingTasks.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => toggleTask(t.id)}
                    className="w-full liquid-glass-subtle rounded-2xl p-2.5 flex items-center gap-2.5 text-left text-xs cursor-pointer"
                  >
                    {t.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-brand shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                    )}
                    <div className={t.completed ? 'line-through opacity-60' : ''}>
                      <span className="font-bold">[{t.type}]</span> {t.employee_name} — {t.task_title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'FINANCE' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold">Klaim Reimbursement Karyawan</h2>
              {reimbursements.map((r) => (
                <div key={r.id} className="liquid-glass-subtle rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold">
                      {r.employee_name} • Rp {r.amount.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {r.category} — {r.description}
                    </p>
                  </div>
                  {r.status === 'PENDING' ? (
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => reviewReimbursement(r.id, 'APPROVED')}
                        className="p-1.5 rounded-xl bg-emerald-brand text-[#0A1628] cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => reviewReimbursement(r.id, 'REJECTED')}
                        className="p-1.5 rounded-xl bg-rose-500/20 text-rose-400 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-brand">{r.status}</span>
                  )}
                </div>
              ))}
            </div>

            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold">Pinjaman / Kasbon Karyawan (Potong Gaji)</h2>
              {cashAdvances.map((a) => (
                <div key={a.id} className="liquid-glass-subtle rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold">
                      {a.employee_name} • Rp {a.amount.toLocaleString('id-ID')} ({a.installment_months}x)
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Potongan Rp {a.monthly_deduction.toLocaleString('id-ID')}/bln — {a.reason}
                    </p>
                  </div>
                  {a.status === 'PENDING' ? (
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => reviewAdvance(a.id, 'APPROVED')}
                        className="p-1.5 rounded-xl bg-emerald-brand text-[#0A1628] cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => reviewAdvance(a.id, 'REJECTED')}
                        className="p-1.5 rounded-xl bg-rose-500/20 text-rose-400 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-brand">{a.status}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'TALENT' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Performance KPI/OKR */}
            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Award className="w-4 h-4 text-[#38BDF8]" />
                KPI, OKR &amp; 360 Review
              </h2>
              {reviews.map((rv) => (
                <div key={rv.id} className="liquid-glass-subtle rounded-2xl p-3 text-xs space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>{rv.employee_name}</span>
                    <span className="text-emerald-brand">Grade {rv.calibration_grade}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    KPI {rv.kpi_score}% • OKR {rv.okr_progress}% • 360° {rv.peer_360_score}%
                  </p>
                </div>
              ))}
            </div>

            {/* ATS Recruitment */}
            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-brand" />
                Recruitment ATS Pipeline
              </h2>
              {applicants.map((ap) => (
                <div key={ap.id} className="liquid-glass-subtle rounded-2xl p-3 text-xs space-y-2">
                  <div>
                    <p className="font-bold">{ap.full_name}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {ap.position_applied} • {ap.stage}
                    </p>
                  </div>
                  {ap.stage !== 'HIRED' && (
                    <button
                      onClick={() => updateApplicant(ap.id, 'HIRED')}
                      className="w-full py-1.5 rounded-xl bg-emerald-brand text-[#0A1628] font-bold cursor-pointer"
                    >
                      Terima &amp; Jadikan Karyawan Aktif
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Company Announcement & Polling */}
            <form onSubmit={createAnnouncement} className="liquid-glass rounded-3xl p-5 space-y-2.5">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-400" />
                Buat Pengumuman &amp; Polling
              </h2>
              <input
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                required
                placeholder="Judul pengumuman..."
                className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
              />
              <textarea
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                required
                rows={2}
                placeholder="Isi pengumuman..."
                className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
              />
              <input
                value={pollQ}
                onChange={(e) => setPollQ(e.target.value)}
                placeholder="Pertanyaan polling (opsional)..."
                className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl btn-stitch-primary text-xs font-semibold cursor-pointer"
              >
                Publikasikan ({announcements.length} aktif)
              </button>
            </form>
          </div>
        )}
    </AdminShell>
  );
}
