'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { UserRole } from '@/types/hikami';

interface ShellUser {
  id: string;
  employee_code: string;
  full_name: string;
  role: UserRole;
}

const HR_MENU = [
  { href: '/admin/live', label: 'Dashboard HR', icon: LayoutDashboard },
  { href: '/admin/employees', label: 'Karyawan', icon: Users },
  { href: '/admin/schedule', label: 'Jadwal & Shift', icon: CalendarClock },
  { href: '/admin/approvals', label: 'E-Approval & Payroll', icon: ShieldCheck, badgeKey: 'approvals' as const },
  { href: '/admin/hris', label: 'HRIS & PPh 21', icon: FileSpreadsheet },
  { href: '/admin/recruitment', label: 'Rekrutmen & Karir', icon: Briefcase },
  { href: '/admin/outlets', label: 'Manajemen Outlet', icon: Building2 },
];

const OPERATIONAL_UNITS = [
  { label: 'Head Office', dot: 'bg-cobalt-brand' },
  { label: 'Central Kitchen', dot: 'bg-emerald-brand' },
  { label: 'Gudang & Cold Storage', dot: 'bg-amber-warning' },
  { label: 'Outlet F&B (8 Cabang)', dot: 'bg-violet-brand' },
  { label: 'Produksi & Pastry', dot: 'bg-sky-info' },
];

const MOBILE_DOCK = [
  { href: '/admin/live', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/employees', label: 'Karyawan', icon: Users },
  { href: '/admin/approvals', label: 'Approval', icon: ShieldCheck },
  { href: '/admin/recruitment', label: 'Karir', icon: Briefcase },
  { href: '/admin/outlets', label: 'Outlet', icon: Building2 },
];

export function AdminShell({
  children,
  unitCount = 14,
  staffCount = 71,
  pendingCount = 3,
}: {
  children: React.ReactNode;
  unitCount?: number;
  staffCount?: number;
  pendingCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickData, setQuickData] = useState<{
    employees: { id: string; full_name: string; employee_code: string; position_title: string }[];
    applicants: { id: string; full_name: string; position_applied: string; stage: string }[];
    outlets: { id: string; code: string; name: string }[];
  }>({ employees: [], applicants: [], outlets: [] });

  useEffect(() => {
    fetch('/api/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setUser(d.user || null))
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!quickOpen || quickData.employees.length > 0) return;
    fetch('/api/workspace', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) =>
        setQuickData({
          employees: d.employees || [],
          applicants: d.applicants || [],
          outlets: d.outlets || [],
        })
      )
      .catch(() => {});
  }, [quickOpen, quickData.employees.length]);

  async function handleLogout() {
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'LOGOUT' }),
    });
    localStorage.removeItem('hikami_active_employee_id');
    window.location.assign('/login');
  }

  const displayName = user?.full_name || 'Usna';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex liquid-mesh-bg text-light-on-surface">
      {/* Desktop Floating Glass Sidebar */}
      <aside className="glass-sidebar hidden lg:flex w-64 shrink-0 self-start sticky top-4 min-h-[calc(100vh-32px)] m-4 mr-0 rounded-2xl flex-col justify-between p-4">
        <div className="flex flex-col gap-5">
          {/* Brand Mark */}
          <div className="flex items-center justify-between px-1">
            <Link href="/admin/live" className="flex items-center shrink-0">
              <img
                src="/brand/hikami-people-horizontal.png"
                alt="Hikami People"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <span
              aria-hidden
              className="text-light-on-surface-variant p-1 rounded-lg border border-light-outline-variant/60 bg-white/60"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </span>
          </div>

          {/* Workspace Card */}
          <div className="flex items-center justify-between p-3 rounded-xl border border-white/80 bg-white/55 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-light-inverse-surface text-light-inverse-on-surface flex items-center justify-center font-bold text-xs shrink-0">
                IG
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-light-on-surface truncate">Inara Group</p>
                <p className="text-[11px] text-light-on-surface-variant truncate">
                  {unitCount} Unit • {staffCount} Staf
                </p>
              </div>
            </div>
          </div>

          {/* Main Menu */}
          <nav aria-label="Menu Utama HR" className="flex flex-col gap-1">
            <span className="text-[10px] font-bold tracking-wider uppercase text-light-on-surface-variant px-2.5 mb-1">
              MENU UTAMA
            </span>
            {HR_MENU.map((item) => {
              const active = pathname === item.href || (item.href === '/admin/live' && pathname === '/admin');
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all ${
                    active
                      ? 'bg-indigo-container text-cobalt-brand shadow-sm border border-white/90'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badgeKey === 'approvals' && (pendingCount > 0 || true) && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-container text-on-amber-container text-[10px] font-bold tabular-nums">
                      {pendingCount || 3}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Operational Units */}
          <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant/60">
            <div className="flex items-center justify-between px-2.5 mb-1">
              <span className="text-[10px] font-bold tracking-wider uppercase text-light-on-surface-variant">
                UNIT OPERASIONAL
              </span>
              <Link
                href="/admin/outlets"
                className="text-light-on-surface-variant hover:text-cobalt-brand text-xs font-bold"
                title="Kelola Outlet"
              >
                +
              </Link>
            </div>
            {OPERATIONAL_UNITS.map((unit) => (
              <Link
                key={unit.label}
                href="/admin/outlets"
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/50 transition"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${unit.dot}`} />
                <span className="truncate">{unit.label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Bottom Utility Links */}
        <div className="flex flex-col gap-1 pt-3 border-t border-light-outline-variant/60 mt-4">
          <Link
            href="/admin/outlets"
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/50 transition"
          >
            <Settings className="w-4 h-4" />
            Pengaturan
          </Link>
          <Link
            href="/about"
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/50 transition"
          >
            <HelpCircle className="w-4 h-4" />
            Pusat Bantuan
          </Link>
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-8">
        {/* Desktop Floating Glass Top Header */}
        <header className="glass-header hidden lg:flex h-16 mx-6 mt-4 rounded-xl px-5 items-center justify-between gap-4 sticky top-4 z-30">
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="flex items-center justify-between w-full max-w-md px-3.5 py-2 rounded-xl stitch-input text-xs text-light-on-surface-variant hover:border-cobalt-brand/40 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="w-4 h-4 text-light-outline" />
              <span>Cari karyawan, NIK, atau unit...</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-[10px] font-medium text-light-on-surface-variant">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifikasi"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative w-10 h-10 rounded-full flex items-center justify-center bg-white/80 border border-white/90 shadow-sm hover:bg-white transition cursor-pointer"
              >
                <Bell className="w-4 h-4 text-light-on-surface" />
                <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-light-error ring-2 ring-white" />
              </button>
              {notifOpen && (
                <div className="glass-popover absolute right-0 mt-2 w-72 rounded-2xl p-3.5 space-y-2 z-50">
                  <div className="flex items-center justify-between pb-1.5 border-b border-light-outline-variant/60">
                    <span className="text-xs font-bold text-light-on-surface">Notifikasi HR</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-light-outline hover:text-light-on-surface cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <Link
                    href="/admin/approvals"
                    onClick={() => setNotifOpen(false)}
                    className="block p-2.5 rounded-xl bg-amber-container/60 hover:bg-amber-container text-xs transition"
                  >
                    <p className="font-bold text-on-amber-container">Antrean E-Approval Level 2</p>
                    <p className="text-[11px] text-light-on-surface-variant mt-0.5">
                      Ada pengajuan cuti/lembur menunggu persetujuan final HR.
                    </p>
                  </Link>
                  <Link
                    href="/admin/recruitment"
                    onClick={() => setNotifOpen(false)}
                    className="block p-2.5 rounded-xl bg-emerald-container/60 hover:bg-emerald-container text-xs transition"
                  >
                    <p className="font-bold text-on-emerald-container">Jadwal Interview &amp; Test</p>
                    <p className="text-[11px] text-light-on-surface-variant mt-0.5">
                      Cek pipeline kandidat &amp; reminder interview hari ini.
                    </p>
                  </Link>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full bg-white/60 border border-white/90">
              <div className="w-8 h-8 rounded-full bg-indigo-container text-cobalt-brand font-bold text-xs flex items-center justify-center">
                {initials}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-light-on-surface">{displayName}</p>
                <p className="text-[10px] font-medium text-light-on-surface-variant">HR Admin</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Keluar"
              className="w-9 h-9 rounded-xl btn-stitch-glass flex items-center justify-center text-light-on-surface-variant hover:text-light-error cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Mobile Floating Glass Top Header */}
        <header className="glass-header flex lg:hidden h-14 mx-3 mt-3 rounded-2xl px-4 items-center justify-between sticky top-3 z-30">
          <Link href="/admin/live" className="flex items-center shrink-0">
            <img
              src="/brand/hikami-people-horizontal.png"
              alt="Hikami People"
              className="h-7 w-auto object-contain"
            />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              aria-label="Cari"
              className="w-8 h-8 rounded-full btn-stitch-glass flex items-center justify-center text-light-on-surface cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifikasi"
              className="relative w-8 h-8 rounded-full btn-stitch-glass flex items-center justify-center text-light-on-surface cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-light-error" />
            </button>
            <div className="w-8 h-8 rounded-full bg-indigo-container text-cobalt-brand font-bold text-[11px] flex items-center justify-center border border-white">
              {initials}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar"
              className="w-8 h-8 rounded-full btn-stitch-glass flex items-center justify-center text-light-error cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-5 space-y-5">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Floating Bottom Dock */}
      <nav
        aria-label="Navigasi Mobile HR"
        className="glass-dock lg:hidden fixed bottom-3 inset-x-3 z-40 rounded-2xl h-16 px-1 grid grid-cols-5 items-center"
      >
        {MOBILE_DOCK.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition ${
                active ? 'text-cobalt-brand font-bold' : 'text-light-on-surface-variant font-medium'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Global Quick Search Modal (Cmd+K / Ctrl+K) */}
      {quickOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="glass-popover rounded-2xl w-full max-w-lg p-4 space-y-3 text-light-on-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl stitch-input">
              <Search className="w-4 h-4 text-cobalt-brand" />
              <input
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Cari nama karyawan, NIK, pelamar, atau unit outlet..."
                className="w-full bg-transparent text-xs font-medium focus:outline-none border-none shadow-none"
              />
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                className="text-[11px] font-bold text-light-outline cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
              {(() => {
                const q = quickQuery.trim().toLowerCase();
                const empMatches = quickData.employees
                  .filter((e) => !q || e.full_name.toLowerCase().includes(q) || e.employee_code.toLowerCase().includes(q))
                  .slice(0, 4);
                const appMatches = quickData.applicants
                  .filter((a) => !q || a.full_name.toLowerCase().includes(q) || a.position_applied.toLowerCase().includes(q))
                  .slice(0, 3);
                const outMatches = quickData.outlets
                  .filter((o) => !q || o.name.toLowerCase().includes(q) || o.code.toLowerCase().includes(q))
                  .slice(0, 3);
                return (
                  <>
                    {empMatches.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase text-light-outline px-2">Karyawan</p>
                        {empMatches.map((e) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => {
                              setQuickOpen(false);
                              router.push('/admin/employees');
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-indigo-container text-left cursor-pointer"
                          >
                            <span className="font-semibold flex items-center gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-cobalt-brand" />
                              {e.full_name} (<span className="font-mono">{e.employee_code}</span>)
                            </span>
                            <span className="text-[11px] text-light-on-surface-variant">{e.position_title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {appMatches.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase text-light-outline px-2">Pelamar Rekrutmen</p>
                        {appMatches.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setQuickOpen(false);
                              router.push(`/admin/recruitment?applicantId=${a.id}`);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-emerald-container/60 text-left cursor-pointer"
                          >
                            <span className="font-semibold">{a.full_name}</span>
                            <span className="text-[11px] text-on-emerald-container font-semibold">
                              {a.position_applied} • {a.stage}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {outMatches.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase text-light-outline px-2">Unit / Outlet</p>
                        {outMatches.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              setQuickOpen(false);
                              router.push('/admin/outlets');
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-sky-container/60 text-left cursor-pointer"
                          >
                            <span className="font-semibold">
                              <span className="font-mono">{o.code}</span> — {o.name}
                            </span>
                            <span className="text-[11px] text-cobalt-brand font-semibold">Kelola Unit →</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
