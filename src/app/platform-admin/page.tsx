'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PortalNavbar } from '@/components/PortalNavbar';
import { Company, Employee, Outlet } from '@/types/hikami';
import { Building2, Check, Crown, ShieldCheck, Users, X } from 'lucide-react';

export default function PlatformAdminPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    setCompanies(d.companies || []);
    setOutlets(d.outlets || []);
    setEmployees(d.employees || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updateCompany(
    companyId: string,
    payload: { approvalStatus?: string; subscriptionPlan?: string; maxEmployees?: number }
  ) {
    await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'PLATFORM_REVIEW_COMPANY', companyId, ...payload }),
    });
    await loadData();
    setToast('Status tenant & kuota perusahaan diperbarui.');
    setTimeout(() => setToast(null), 4000);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PortalNavbar subtitle="Dashboard Hikami People — Platform Owner Control" />

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        <div className="liquid-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#10B981] flex items-center justify-center text-[#0A1628]">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">Dashboard Hikami People (Platform Owner)</h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                ACC pendaftaran perusahaan/HR baru, kelola paket langganan, kuota karyawan, dan Company Invite Code.
              </p>
            </div>
          </div>
          <div className="flex gap-3 text-xs">
            <div className="liquid-glass-subtle rounded-2xl px-4 py-2 text-center">
              <p className="text-slate-600 dark:text-slate-400">Total Tenant</p>
              <p className="text-lg font-black text-[#38BDF8]">{companies.length}</p>
            </div>
            <div className="liquid-glass-subtle rounded-2xl px-4 py-2 text-center">
              <p className="text-slate-600 dark:text-slate-400">Unit Aktif</p>
              <p className="text-lg font-black text-[#10B981]">{outlets.filter((o) => o.is_active).length}</p>
            </div>
            <div className="liquid-glass-subtle rounded-2xl px-4 py-2 text-center">
              <p className="text-slate-600 dark:text-slate-400">Total User</p>
              <p className="text-lg font-black">{employees.length}</p>
            </div>
          </div>
        </div>

        {toast && (
          <div className="rounded-2xl p-3 bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] text-xs font-bold">
            {toast}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {companies.map((c) => (
            <div key={c.id} className="liquid-glass rounded-3xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                      c.approval_status === 'ACTIVE'
                        ? 'bg-[#10B981]/20 text-[#10B981]'
                        : c.approval_status === 'PENDING_APPROVAL'
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'bg-rose-500/20 text-rose-400'
                    }`}
                  >
                    {c.approval_status}
                  </span>
                  <h2 className="text-base font-extrabold mt-1.5 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#38BDF8]" />
                    {c.name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Slug: <code>{c.slug}</code> • Invite Code:{' '}
                    <strong className="text-[#38BDF8] font-mono">{c.invite_code || 'Belum terbit'}</strong>
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-xl liquid-glass-subtle">
                  {c.subscription_plan}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="liquid-glass-subtle rounded-2xl p-3">
                  <p className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Kuota Karyawan
                  </p>
                  <select
                    value={c.max_employees}
                    onChange={(e) => updateCompany(c.id, { maxEmployees: Number(e.target.value) })}
                    className="mt-1 w-full bg-transparent font-bold focus:outline-none"
                  >
                    <option value={50}>50 Karyawan (Trial/Starter)</option>
                    <option value={100}>100 Karyawan (Business)</option>
                    <option value={250}>250 Karyawan (Enterprise)</option>
                    <option value={1000}>1.000 Karyawan (Unlimited)</option>
                  </select>
                </div>
                <div className="liquid-glass-subtle rounded-2xl p-3">
                  <p className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Paket Langganan
                  </p>
                  <select
                    value={c.subscription_plan}
                    onChange={(e) => updateCompany(c.id, { subscriptionPlan: e.target.value })}
                    className="mt-1 w-full bg-transparent font-bold focus:outline-none"
                  >
                    <option value="TRIAL">TRIAL</option>
                    <option value="STARTER">STARTER</option>
                    <option value="BUSINESS">BUSINESS</option>
                    <option value="ENTERPRISE">ENTERPRISE</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2">
                {c.approval_status !== 'ACTIVE' && (
                  <button
                    onClick={() => updateCompany(c.id, { approvalStatus: 'ACTIVE' })}
                    className="flex-1 py-2.5 rounded-2xl bg-[#10B981] text-[#0A1628] text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Check className="w-4 h-4" /> ACC &amp; Terbitkan Invite Code
                  </button>
                )}
                {c.approval_status === 'ACTIVE' && (
                  <button
                    onClick={() => updateCompany(c.id, { approvalStatus: 'SUSPENDED' })}
                    className="flex-1 py-2.5 rounded-2xl bg-rose-500/20 text-rose-400 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" /> Suspend Tenant
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
