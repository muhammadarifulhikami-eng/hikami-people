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
    <div className="min-h-screen flex flex-col relative overflow-hidden liquid-mesh-bg text-light-on-surface">
      <PortalNavbar subtitle="Connecting People" />

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        {/* Hero About */}
        <section className="text-center space-y-4">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight text-light-on-surface">
            Hikami People: Satu Tempat
            <br />
            untuk HR, Manager, &amp; Karyawan
          </h1>
          <p className="text-sm sm:text-base text-light-on-surface-variant max-w-2xl mx-auto leading-relaxed">
            Menghubungkan seluruh tim dengan aman, dari presensi, kolaborasi harian, hingga payroll terintegrasi.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-container text-on-emerald-container text-[11px] font-semibold">
              <Shield className="w-3.5 h-3.5" />
              6 Lapisan Keamanan Zero-Trust
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-container text-cobalt-brand text-[11px] font-semibold">
              <Smartphone className="w-3.5 h-3.5" />
              iOS PWA &amp; Android APK
            </span>
          </div>
        </section>

        {/* Unified Workspace Portal */}
        <section className="space-y-5">
          <h2 className="text-center text-lg sm:text-xl font-bold text-light-on-surface">
            Unified Workspace Portal
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WORKSPACE_PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link
                  key={portal.href}
                  href={portal.href}
                  className="group glass-card rounded-2xl p-6 transition-all flex flex-col justify-between gap-4 hover:-translate-y-0.5"
                >
                  <div className="space-y-3">
                    <div className="h-10 w-10 rounded-xl bg-indigo-container text-cobalt-brand flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-light-on-surface">
                        {portal.title}
                      </h3>
                      <p className="text-xs text-light-on-surface-variant mt-1.5 leading-relaxed">
                        {portal.desc}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-cobalt-brand group-hover:translate-x-1 transition-transform">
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
          <h2 className="text-lg sm:text-xl font-bold text-light-on-surface">
            Infrastruktur &amp; Keamanan
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-card rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-bold text-light-on-surface">
                6 Lapisan Keamanan Zero-Trust
              </h3>
              <ul className="space-y-2.5">
                {ZERO_TRUST_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-xs text-light-on-surface-variant">
                    <CheckCircle2 className="w-4 h-4 text-emerald-brand shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="glass-card rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-bold text-light-on-surface">
                Multi-Platform &amp; iOS Friendly
              </h3>
              <ul className="space-y-2.5">
                {PLATFORM_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-xs text-light-on-surface-variant">
                    <CheckCircle2 className="w-4 h-4 text-cobalt-brand shrink-0 mt-0.5" />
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
