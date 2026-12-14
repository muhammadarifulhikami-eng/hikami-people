'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Building2, CalendarClock, FileSpreadsheet, HelpCircle, LayoutDashboard, Settings, ShieldCheck, Users } from 'lucide-react';

const HR_MENU = [
  { href: '/admin/live', label: 'Dashboard HR', icon: LayoutDashboard },
  { href: '/admin/hris', label: 'Karyawan', icon: Users },
  { href: '/admin/outlets', label: 'Jadwal & Shift', icon: CalendarClock },
  { href: '/admin/approvals', label: 'E-Approval & Payroll', icon: ShieldCheck, badge: 3 },
  { href: '/admin/hris', label: 'HRIS & PPh 21', icon: FileSpreadsheet },
  { href: '/admin/recruitment', label: 'Rekrutmen & Karir', icon: Briefcase },
  { href: '/admin/outlets', label: 'Manajemen Outlet', icon: Building2 },
];

const OPERATIONAL_UNITS = [
  { label: 'Head Office', dot: 'bg-cobalt-brand' },
  { label: 'Central Kitchen', dot: 'bg-emerald-brand' },
  { label: 'Gudang & Cold Storage', dot: 'bg-amber-warning' },
  { label: 'Outlet F&B (8 Cabang)', dot: 'bg-cobalt-brand' },
  { label: 'Produksi & Pastry', dot: 'bg-sky-info' },
];

export function AdminSidebar({ unitCount = 14, staffCount = 71 }: { unitCount?: number; staffCount?: number }) {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-3">
      <div className="glass-sidebar rounded-3xl p-4 space-y-4 sticky top-24">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/60 dark:border-white/10">
          <div className="h-9 w-9 rounded-xl bg-light-inverse-surface text-white flex items-center justify-center font-black text-xs">
            IG
          </div>
          <div>
            <p className="text-xs font-extrabold text-light-on-surface dark:text-white">Inara Group</p>
            <p className="text-[10px] text-light-on-surface-variant dark:text-slate-400">
              {unitCount} Unit • {staffCount} Staf
            </p>
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-2 pb-1">MENU UTAMA</p>
          {HR_MENU.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition ${
                  active
                    ? 'bg-indigo-container text-cobalt-brand shadow-sm border border-white/90'
                    : 'text-light-on-surface-variant dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-container text-on-amber-container text-[10px] font-extrabold">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>

        <div className="space-y-1.5 text-xs pt-2 border-t border-slate-200/60 dark:border-white/10">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-2 pb-0.5">UNIT OPERASIONAL</p>
          {OPERATIONAL_UNITS.map((unit) => (
            <Link
              key={unit.label}
              href="/admin/outlets"
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-light-on-surface-variant hover:bg-white/50 transition font-medium"
            >
              <span className={`w-2 h-2 rounded-full ${unit.dot}`} />
              <span className="truncate">{unit.label}</span>
            </Link>
          ))}
        </div>

        <div className="space-y-1 text-xs pt-2 border-t border-slate-200/60 dark:border-white/10">
          <Link href="/admin/outlets" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-light-on-surface-variant hover:bg-white/50 transition font-medium">
            <Settings className="w-4 h-4" />
            Pengaturan
          </Link>
          <Link href="/about" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-light-on-surface-variant hover:bg-white/50 transition font-medium">
            <HelpCircle className="w-4 h-4" />
            Pusat Bantuan
          </Link>
        </div>
      </div>
    </aside>
  );
}
