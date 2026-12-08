'use client';

import React from 'react';
import Link from 'next/link';
import { PortalNavbar } from '@/components/PortalNavbar';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Shield,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';

const WORKSPACE_PORTALS = [
  {
    href: '/app',
    title: 'Portal 1: Karyawan',
    desc: 'Presensi GPS/Wi-Fi & Liveness, pengajuan cuti/izin/lembur, tukar shift, serta akses slip gaji digital.',
    icon: Smartphone,
  },
  {
    href: '/manager',
    title: 'Portal 2: Manager & Supervisor',
    desc: 'Persetujuan instan Level 1, penjadwalan shift lintas zona waktu, dan pantauan kehadiran tim real-time.',
    icon: Users,
  },
  {
    href: '/admin/live',
    title: 'Portal 3: HR & Payroll Admin',
    desc: 'Database 70+ karyawan terpusat, inspeksi foto, ekspor Excel live-formula 30 hari, serta payroll PPh 21 & BPJS.',
    icon: Wallet,
  },
  {
    href: '/admin/outlets',
    title: 'Portal 4: Platform & Outlet Owner',
    desc: 'Manajemen multi-cabang dinamis, pin geofencing Google Maps, Wi-Fi BSSID, dan kontrol Zero-Trust.',
    icon: Building2,
  },
];

const ZERO_TRUST_FEATURES = [
  'Spatial Checks (GPS Haversine & Wi-Fi BSSID)',
  'Anti Fake-GPS & Deteksi Impossible Travel',
  'Liveness Detection & Kamera Langsung (Anti Galeri)',
  'Enkripsi Server-Side & Audit Log Terverifikasi',
];

const PLATFORM_FEATURES = [
  'PWA Ringan untuk iOS Safari & Desktop',
  'Capacitor Android APK Native Ready',
  'Dukungan Biometrik Perangkat (Face ID / Touch ID)',
  'Integrasi Kamera & Lokasi Real-Time',
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden text-white bg-gradient-to-br from-[#071516] via-[#060E14] to-[#07191D]">
      {/* Signature Dark Brand Atmospheric Glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed -top-24 right-1/4 w-[480px] h-[480px] rounded-full bg-[#10B981]/18 blur-[130px]"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed bottom-0 left-1/5 w-[440px] h-[440px] rounded-full bg-[#0EA5E9]/15 blur-[130px]"
      />

      <PortalNavbar subtitle="Connecting People" hideThemeToggle variant="dark" />

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        {/* Hero About (Tanpa Tombol Login & Sign Up) */}
        <section className="text-center space-y-4">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight text-white">
            Hikami People: Satu Tempat
            <br />
            untuk HR, Manager, &amp; Karyawan
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Menghubungkan seluruh tim dengan aman, dari presensi, kolaborasi harian, hingga payroll terintegrasi.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.07] border border-white/15 text-[11px] font-semibold text-slate-200">
              <Shield className="w-3.5 h-3.5 text-[#10B981]" />
              6 Lapisan Keamanan Zero-Trust
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.07] border border-white/15 text-[11px] font-semibold text-slate-200">
              <Smartphone className="w-3.5 h-3.5 text-[#38BDF8]" />
              iOS PWA &amp; Android APK
            </span>
          </div>
        </section>

        {/* Unified Workspace Portal */}
        <section className="space-y-5">
          <h2 className="text-center text-lg sm:text-xl font-extrabold text-white">
            Unified Workspace Portal
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WORKSPACE_PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link
                  key={portal.href}
                  href={portal.href}
                  className="group rounded-3xl p-6 bg-white/[0.05] hover:bg-white/[0.09] backdrop-blur-xl border border-white/15 shadow-xl transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="h-10 w-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-slate-100 group-hover:text-[#10B981] transition">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-white">
                        {portal.title}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                        {portal.desc}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] group-hover:translate-x-1 transition-transform">
                    Buka Portal
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Infrastruktur & Keamanan */}
        <section id="keamanan" className="space-y-5 scroll-mt-24">
          <h2 className="text-lg sm:text-xl font-extrabold text-white">
            Infrastruktur &amp; Keamanan
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl p-6 bg-white/[0.05] backdrop-blur-xl border border-white/15 shadow-xl space-y-3">
              <h3 className="text-sm font-extrabold text-white">
                6 Lapisan Keamanan Zero-Trust
              </h3>
              <ul className="space-y-2.5">
                {ZERO_TRUST_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl p-6 bg-white/[0.05] backdrop-blur-xl border border-white/15 shadow-xl space-y-3">
              <h3 className="text-sm font-extrabold text-white">
                Multi-Platform &amp; iOS Friendly
              </h3>
              <ul className="space-y-2.5">
                {PLATFORM_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
