'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Building2, FileSpreadsheet, LayoutDashboard, ShieldCheck } from 'lucide-react';

const HR_MENU = [
  { href: '/admin/live', label: 'Dashboard HR', icon: LayoutDashboard },
  { href: '/admin/approvals', label: 'E-Approval & Payroll', icon: ShieldCheck },
  { href: '/admin/hris', label: 'HRIS & PPh 21', icon: FileSpreadsheet },
  { href: '/admin/recruitment', label: 'Rekrutmen & Karir', icon: Briefcase },
  { href: '/admin/outlets', label: 'Manajemen Outlet', icon: Building2 },
];

export function AdminSidebar({ unitCount = 14, staffCount = 71 }: { unitCount?: number; staffCount?: number }) {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex w-60 shrink-0 flex-col gap-3">
      <div className="frosted-glass rounded-3xl p-4 space-y-4 sticky top-24">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/60 dark:border-white/10">
          <div className="h-9 w-9 rounded-xl bg-[#0EA5E9]/15 text-[#0EA5E9] flex items-center justify-center font-black">
            IG
          </div>
          <div>
            <p className="text-xs font-extrabold">Inara Group</p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">
              {unitCount} Unit • {staffCount} Staf
            </p>
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-2 pb-1">Menu HR</p>
          {HR_MENU.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold transition ${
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
      </div>
    </aside>
  );
}
