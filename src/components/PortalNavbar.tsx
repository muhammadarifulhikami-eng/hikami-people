'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { UserRole } from '@/types/hikami';
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Smartphone,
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
  { href: '/app', label: 'Portal Karyawan', icon: Smartphone, roles: ['EMPLOYEE'] },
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
}: {
  subtitle?: string;
  hideDesktopNav?: boolean;
  hideThemeToggle?: boolean;
  variant?: 'auto' | 'dark';
}) {
  const pathname = usePathname();
  const router = useRouter();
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

  const visibleItems = user ? NAV_ITEMS.filter((item) => item.roles.includes(user.role)) : [];

  const homeHref = !user
    ? '/'
    : user.role === 'PLATFORM_OWNER'
    ? '/platform-admin'
    : user.role === 'HR_ADMIN'
    ? '/admin/live'
    : user.role === 'OUTLET_MANAGER'
    ? '/manager'
    : '/app';

  const initials = user
    ? user.full_name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '';

  return (
    <header className="glass-header sticky top-4 z-40 mx-4 sm:mx-6 mt-4 rounded-xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4 text-light-on-surface">
      <Link href={homeHref} className="flex items-center gap-3.5 min-w-0">
        <img
          src="/brand/hikami-people-horizontal.png"
          alt="Hikami People"
          className="h-8 w-auto object-contain shrink-0"
        />
        <span className="hidden sm:block h-7 w-px bg-light-outline-variant shrink-0" />
        <div className="hidden sm:flex flex-col min-w-0">
          <span className="text-[13px] font-semibold text-light-on-surface leading-tight truncate">
            HRIS &amp; Attendance Platform
          </span>
          <span className="text-[11px] font-medium text-light-on-surface-variant leading-tight truncate">
            {subtitle || 'Connecting People'}
          </span>
        </div>
      </Link>

      {!hideDesktopNav && visibleItems.length > 0 && (
        <nav className="hidden lg:flex items-center gap-1">
          {visibleItems.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  active
                    ? 'bg-indigo-container text-cobalt-brand shadow-sm border border-white'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        {!user && (
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/careers"
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                pathname.startsWith('/careers')
                  ? 'bg-indigo-container text-cobalt-brand'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/60'
              }`}
            >
              Karir
            </Link>
            <Link
              href="/about"
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                pathname === '/about'
                  ? 'bg-indigo-container text-cobalt-brand'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/60'
              }`}
            >
              Tentang
            </Link>
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-container text-on-emerald-container text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              SSO Aktif
            </span>
          </div>
        )}

        {user && user.role === 'OUTLET_MANAGER' && (
          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-container text-on-emerald-container text-[11px] font-semibold">
            <Users className="w-3.5 h-3.5" />
            Outlet Manager
          </span>
        )}

        {user && user.role === 'HR_ADMIN' && (
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl stitch-input text-xs text-light-on-surface-variant font-medium cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Cari...</span>
            <kbd className="px-1.5 py-0.5 rounded bg-light-surface-container-low text-[10px] font-mono">⌘K</kbd>
          </button>
        )}

        {user && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-indigo-container text-cobalt-brand font-bold text-xs flex items-center justify-center border border-white">
              {initials}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-bold text-light-on-surface">{user.full_name}</p>
              <p className="text-[10px] font-medium text-light-on-surface-variant">
                {user.role === 'OUTLET_MANAGER'
                  ? 'Outlet Manager'
                  : user.role === 'HR_ADMIN'
                  ? 'HR Admin'
                  : user.role.replace(/_/g, ' ')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-stitch-glass px-3 py-1.5 rounded-lg text-xs font-semibold text-light-on-surface hover:text-light-error flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        )}

        {visibleItems.length > 0 && !hideDesktopNav && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 rounded-lg btn-stitch-glass text-light-on-surface cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        )}
      </div>

      {mobileMenuOpen && visibleItems.length > 0 && (
        <div className="lg:hidden absolute top-full left-0 right-0 mt-2 glass-popover rounded-2xl p-2 space-y-1 z-50">
          {visibleItems.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active ? 'bg-indigo-container text-cobalt-brand' : 'text-light-on-surface-variant hover:bg-white/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      )}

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
                className="w-full bg-transparent text-xs font-medium focus:outline-none"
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
              {quickData.employees
                .filter(
                  (e) =>
                    !quickQuery.trim() ||
                    e.full_name.toLowerCase().includes(quickQuery.toLowerCase()) ||
                    e.employee_code.toLowerCase().includes(quickQuery.toLowerCase())
                )
                .slice(0, 4)
                .map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      router.push('/admin/employees');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-indigo-container text-left cursor-pointer"
                  >
                    <span className="font-semibold">
                      {e.full_name} ({e.employee_code})
                    </span>
                    <span className="text-[11px] text-light-on-surface-variant">{e.position_title}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
