'use client';

import React from 'react';
import Link from 'next/link';
import { PortalNavbar } from '@/components/PortalNavbar';
import { ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react';

function EmployeePortalArt() {
  return (
    <svg viewBox="0 0 110 88" className="w-24 h-20 mx-auto drop-shadow-[0_6px_14px_rgba(16,185,129,0.28)]">
      <defs>
        <linearGradient id="phoneBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#1E293B" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="fpGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <g transform="rotate(-7 55 44)">
        <rect x="31" y="6" width="48" height="76" rx="10" fill="url(#phoneBody)" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="1.5" />
        <rect x="35" y="11" width="40" height="66" rx="7" fill="#0A1920" />
        <rect x="49" y="13.5" width="12" height="2.2" rx="1.1" fill="#475569" />
        {/* Fingerprint arcs */}
        <circle cx="55" cy="44" r="15" fill="#10B981" fillOpacity="0.14" />
        <path d="M46 45 C46 37, 64 37, 64 45" stroke="url(#fpGlow)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M49 48 C49 41, 61 41, 61 48 C61 53, 58 55, 55 56" stroke="url(#fpGlow)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M52 51 C52 46, 58 46, 58 51 C58 54, 55 56, 52 57" stroke="url(#fpGlow)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M55 44 L55 51" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function ManagerPortalArt() {
  return (
    <svg viewBox="0 0 110 88" className="w-24 h-20 mx-auto drop-shadow-[0_6px_14px_rgba(16,185,129,0.22)]">
      <defs>
        <linearGradient id="mgrSlate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="barGreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      {/* Person silhouette with crisp contrast in Light & Dark modes */}
      <circle cx="43" cy="27" r="12" fill="url(#mgrSlate)" />
      <path d="M22 65 C22 49, 64 49, 64 65 L64 70 L22 70 Z" fill="url(#mgrSlate)" />
      <path d="M39 50 L43 60 L47 50 Z" fill="#F8FAFC" />
      {/* Analytics bars */}
      <rect x="64" y="50" width="8" height="20" rx="2" fill="url(#barGreen)" />
      <rect x="75" y="40" width="8" height="30" rx="2" fill="url(#barGreen)" />
      <rect x="86" y="29" width="8" height="41" rx="2" fill="url(#barGreen)" />
    </svg>
  );
}

function HrPortalArt() {
  return (
    <svg viewBox="0 0 110 88" className="w-24 h-20 mx-auto drop-shadow-[0_6px_14px_rgba(56,189,248,0.22)]">
      <defs>
        <linearGradient id="winGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="hrGreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>
      <rect x="14" y="14" width="82" height="58" rx="9" fill="url(#winGlass)" stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1.4" />
      <line x1="14" y1="26" x2="96" y2="26" stroke="#94A3B8" strokeOpacity="0.3" strokeWidth="1" />
      <circle cx="22" cy="20" r="2.2" fill="#F87171" />
      <circle cx="29" cy="20" r="2.2" fill="#FBBF24" />
      <circle cx="36" cy="20" r="2.2" fill="#34D399" />
      {/* Gear */}
      <circle cx="37" cy="48" r="10.5" fill="none" stroke="#CBD5E1" strokeWidth="4.2" strokeDasharray="4.5 2.5" />
      <circle cx="37" cy="48" r="4.2" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.5" />
      {/* Growth Chart */}
      <rect x="58" y="52" width="6.5" height="12" rx="1.5" fill="url(#hrGreen)" />
      <rect x="68" y="46" width="6.5" height="18" rx="1.5" fill="url(#hrGreen)" />
      <rect x="78" y="39" width="6.5" height="25" rx="1.5" fill="url(#hrGreen)" />
      <path d="M56 44 L69 36 L83 31" stroke="#6EE7B7" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M78 30 L84 31 L82 36" stroke="#6EE7B7" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const PORTAL_CARDS = [
  { href: '/app', label: 'Portal Karyawan', Art: EmployeePortalArt },
  { href: '/manager', label: 'Portal Manager', Art: ManagerPortalArt },
  { href: '/admin/live', label: 'Portal HR Admin', Art: HrPortalArt },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden text-white bg-gradient-to-br from-[#071516] via-[#060E14] to-[#07191D]">
      {/* Signature Dark Brand Atmospheric Glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed -top-28 left-1/3 w-[560px] h-[560px] rounded-full bg-[#10B981]/20 blur-[140px]"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed bottom-0 right-1/4 w-[480px] h-[480px] rounded-full bg-[#0EA5E9]/15 blur-[130px]"
      />

      <PortalNavbar subtitle="Connecting People" hideThemeToggle variant="dark" />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-3xl mx-auto text-center space-y-5">
          {/* Glowing App Icon Squircle */}
          <div className="flex justify-center">
            <div className="relative group">
              <div className="absolute -inset-2.5 rounded-[32px] bg-gradient-to-br from-[#10B981]/45 via-[#38BDF8]/25 to-transparent blur-xl opacity-80 group-hover:opacity-100 transition" />
              <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-[26px] bg-white/[0.06] backdrop-blur-2xl border border-white/20 shadow-2xl p-4 flex items-center justify-center overflow-hidden">
                <img
                  src="/brand/hikami-h-transparent.png"
                  alt="Hikami People Icon"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          </div>

          {/* Subtitle Pill */}
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-white/[0.07] backdrop-blur-xl border border-white/15 text-[11px] font-semibold tracking-wide text-slate-200 shadow-sm">
              Zero-Trust HRIS &amp; Attendance
            </span>
          </div>

          {/* Floating Cream & Emerald Wordmark + Headline */}
          <div className="space-y-2.5">
            <div className="flex justify-center">
              <img
                src="/brand/hikami-wordmark-transparent.png"
                alt="HIKAMI PEOPLE"
                className="h-12 sm:h-14 w-auto object-contain"
              />
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white pt-1">
              Pusat Kerja Terpadu untuk Seluruh Organisasi Anda.
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
              Menyatukan HR, Manager, dan Karyawan dalam satu ekosistem tangguh. Rasakan kemudahan mengelola kehadiran
              dan payroll dengan sistem Zero-Trust yang andal.
            </p>
          </div>

          {/* 3 Dark Glass Portal Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 max-w-2xl mx-auto">
            {PORTAL_CARDS.map((card) => {
              const Art = card.Art;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group rounded-3xl p-4 sm:p-5 bg-white/[0.06] hover:bg-white/[0.11] backdrop-blur-2xl border border-white/15 hover:border-[#10B981]/50 shadow-xl hover:-translate-y-0.5 transition-all flex flex-col items-center gap-2.5"
                >
                  <div className="group-hover:scale-105 transition-transform">
                    <Art />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {card.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Primary Action Pills */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <Link
              href="/login"
              className="w-full sm:w-auto min-w-[215px] px-7 py-3.5 rounded-full bg-gradient-to-r from-[#10B981] via-[#14B8A6] to-[#0EA5E9] text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-[#10B981]/25 hover:scale-[1.02] active:scale-[0.99] transition flex items-center justify-center gap-2"
            >
              Masuk Sekarang
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login?view=signup"
              className="w-full sm:w-auto min-w-[225px] px-7 py-3.5 rounded-full bg-white/[0.07] hover:bg-white/[0.13] backdrop-blur-xl border border-white/25 text-white text-xs sm:text-sm font-bold shadow-sm hover:scale-[1.02] transition flex items-center justify-center gap-1.5"
            >
              Kemitraan Baru / Register
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Join Code Hint */}
          <p className="text-[11px] font-medium text-slate-400">
            Masuk dengan NIK / Join Code Perusahaan
          </p>

          {/* Bottom Trust Strip with Apple & Android Icons */}
          <div className="pt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Keamanan Zero-Trust</span>
            <span>•</span>
            <span>iOS Friendly PWA</span>
            <span>•</span>
            <span>Android APK</span>
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current ml-1 opacity-80" aria-label="iOS">
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
            </svg>
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current opacity-80" aria-label="Android">
              <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24a11.43 11.43 0 0 0-8.94 0L5.65 5.67c-.19-.28-.54-.37-.83-.22-.3.16-.42.54-.26.85l1.84 3.18C4.82 10.75 3.6 12.66 3.5 14.8h17c-.1-2.14-1.32-4.05-2.9-5.32zM9 12.75a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7zm6 0a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7zM5 16h14v4.5A1.5 1.5 0 0 1 17.5 22h-11A1.5 1.5 0 0 1 5 20.5V16z" />
            </svg>
          </div>
        </div>
      </main>
    </div>
  );
}
