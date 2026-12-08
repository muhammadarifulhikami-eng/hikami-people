'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from './ThemeProvider';
import { UserRole } from '@/types/hikami';
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Smartphone,
  Sun,
  Users,
  Crown,
  X,
} from 'lucide-react';

interface NavUser {
  id: string;
  employee_code: string;
  full_name: string;
  role: UserRole;
}

const NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}> = [
  { href: '/app', label: 'Mobile Karyawan', icon: Smartphone, roles: ['EMPLOYEE'] },
  { href: '/manager', label: 'Outlet Manager', icon: Users, roles: ['OUTLET_MANAGER'] },
  { href: '/admin/live', label: 'HR Command', icon: LayoutDashboard, roles: ['HR_ADMIN'] },
  { href: '/admin/approvals', label: 'E-Approval & Payroll', icon: ShieldCheck, roles: ['HR_ADMIN'] },
  { href: '/admin/hris', label: 'HRIS & PPh 21', icon: Users, roles: ['HR_ADMIN'] },
  { href: '/admin/outlets', label: 'Manajemen Outlet', icon: Building2, roles: ['HR_ADMIN'] },
  { href: '/platform-admin', label: 'Hikami People', icon: Crown, roles: ['PLATFORM_OWNER'] },
];

export function PortalNavbar({
  subtitle,
  hideDesktopNav = false,
  hideThemeToggle = false,
  variant = 'auto',
}: {
  subtitle?: string;
  hideDesktopNav?: boolean;
  hideThemeToggle?: boolean;
  variant?: 'auto' | 'dark';
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<NavUser | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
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
    if (!user || user.role !== 'HR_ADMIN') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user]);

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
    setUser(null);
    window.location.assign('/login');
  }

  const visibleItems = user
    ? NAV_ITEMS.filter((item) => item.roles.includes(user.role))
    : [];

  const homeHref = !user
    ? '/'
    : user.role === 'PLATFORM_OWNER'
    ? '/platform-admin'
    : user.role === 'HR_ADMIN'
    ? '/admin/live'
    : user.role === 'OUTLET_MANAGER'
    ? '/manager'
    : '/app';

  return (
    <header className="sticky top-0 z-40 safe-top px-3 pt-3 sm:px-6">
      <div
        className={`mx-auto max-w-7xl rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 text-white backdrop-blur-2xl transition-colors ${
          variant === 'dark'
            ? 'bg-[#091B1E]/90 border border-[#10B981]/25 shadow-[0_12px_32px_rgba(9,27,30,0.28)]'
            : 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#0EA5E9] dark:from-[#0A1628]/95 dark:via-[#0A1628]/95 dark:to-[#0A1628]/95 border border-white/25 dark:border-white/15 shadow-[0_12px_28px_rgba(16,185,129,0.22)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
        }`}
      >
        <Link href={homeHref} className="flex items-center gap-3 min-w-0">
          <img
            src="/brand/hikami-people-horizontal.png"
            alt="Hikami People"
            className="h-8 sm:h-9 w-auto object-contain shrink-0"
          />
          <span className="hidden md:block h-7 w-px bg-white/15 shrink-0" />
          <div className="hidden md:block min-w-0">
            <div className="text-xs font-extrabold tracking-tight text-white leading-tight truncate">
              HRIS &amp; Attendance Platform
            </div>
            <p className="text-[11px] font-medium text-slate-300 leading-tight truncate">
              {subtitle || 'Connecting People'}
            </p>
          </div>
        </Link>

        {!hideDesktopNav && (
          <nav className="hidden lg:flex items-center gap-1">
            {visibleItems.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#10B981] text-[#071516] shadow-sm'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {!user && (
            <div className="flex items-center gap-4 text-xs font-semibold mr-1">
              <Link
                href="/careers"
                className={`transition ${
                  pathname.startsWith('/careers')
                    ? 'text-[#FDE68A] font-bold'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                Karir
              </Link>
              <Link
                href="/about"
                className={`transition ${
                  pathname === '/about'
                    ? 'text-[#34D399] font-bold'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                About
              </Link>
            </div>
          )}
          {visibleItems.length > 0 && (
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-xl bg-white/10 border border-white/15 text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}
          {user && user.role === 'HR_ADMIN' && (
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs text-white/95 font-semibold cursor-pointer transition"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Cari...</span>
              <kbd className="px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-mono">Ctrl+K</kbd>
            </button>
          )}
          {user && (
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:block text-right whitespace-nowrap">
                <p className="text-xs font-bold leading-none text-white">{user.full_name}</p>
                <p className="text-[10px] text-white/85 font-semibold">{user.role.replace(/_/g, ' ')}</p>
              </div>
              <button
                onClick={handleLogout}
                className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 flex items-center gap-1 cursor-pointer transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          )}
          {!hideThemeToggle && (
            <button
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark Mode"
              className="flex items-center gap-1.5 cursor-pointer group"
            >
              <span className="w-10 h-5 rounded-full bg-white/15 border border-white/25 p-0.5 flex items-center transition-all">
                <span
                  className={`w-4 h-4 rounded-full bg-[#F5E6CA] shadow-sm transition-transform ${
                    theme === 'dark' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
              <span className="p-1.5 rounded-xl bg-white/10 border border-white/15 group-hover:bg-white/20 transition">
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#38BDF8]" /> : <Moon className="w-3.5 h-3.5 text-[#F5E6CA]" />}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Hamburger Drawer (Clean Separation from Desktop) */}
      {mobileMenuOpen && visibleItems.length > 0 && (
        <div className="lg:hidden mt-2 glass-popover rounded-2xl p-2 space-y-1">
          {visibleItems.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-[#0EA5E9] text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/40 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
      {/* Global Quick Search Modal (Ctrl+K / Cmd+K for HR) */}
      {quickOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="glass-popover rounded-3xl w-full max-w-lg p-4 space-y-3 text-slate-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-2xl liquid-glass-subtle">
              <Search className="w-4 h-4 text-[#0EA5E9]" />
              <input
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Cari nama karyawan, NIK, pelamar, atau unit outlet..."
                className="w-full bg-transparent text-xs font-semibold focus:outline-none"
              />
              <button onClick={() => setQuickOpen(false)} className="text-[11px] font-bold text-slate-500 cursor-pointer">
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
                        <p className="text-[10px] font-bold uppercase text-slate-500 px-2">Karyawan</p>
                        {empMatches.map((e) => (
                          <button
                            key={e.id}
                            onClick={() => {
                              setQuickOpen(false);
                              router.push('/admin/live');
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#0EA5E9]/15 text-left cursor-pointer"
                          >
                            <span className="font-bold">{e.full_name} ({e.employee_code})</span>
                            <span className="text-[11px] text-slate-500">{e.position_title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {appMatches.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase text-slate-500 px-2">Pelamar Rekrutmen</p>
                        {appMatches.map((a) => (
                          <button
                            key={a.id}
                            onClick={() => {
                              setQuickOpen(false);
                              router.push(`/admin/recruitment?applicantId=${a.id}`);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#10B981]/15 text-left cursor-pointer"
                          >
                            <span className="font-bold">{a.full_name}</span>
                            <span className="text-[11px] text-[#10B981] font-semibold">{a.position_applied} • {a.stage}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {outMatches.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase text-slate-500 px-2">Unit / Outlet</p>
                        {outMatches.map((o) => (
                          <button
                            key={o.id}
                            onClick={() => {
                              setQuickOpen(false);
                              router.push('/admin/outlets');
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#0EA5E9]/15 text-left cursor-pointer"
                          >
                            <span className="font-bold">{o.code} — {o.name}</span>
                            <span className="text-[11px] text-[#0EA5E9]">Kelola Unit →</span>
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
    </header>
  );
}
