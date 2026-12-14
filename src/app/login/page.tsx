'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PortalNavbar } from '@/components/PortalNavbar';
import { getPersistentDeviceId } from '@/lib/attendanceClientSecurity';
import { ArrowRight, Building2, CheckCircle2, ChevronLeft, Eye, EyeOff, Lock, MapPin, ShieldCheck, Smartphone, User } from 'lucide-react';

type AuthView = 'LOGIN' | 'SIGNUP_LOCATION' | 'SIGNUP_FORM' | 'OTP_VERIFY' | 'COMPANY_SIGNUP';

const DEMO_ACCOUNTS = [
  { label: 'Hikami People (Owner)', code: 'OWN-001', pass: 'HikamiOwner#2026' },
  { label: 'HR Admin (Usna)', code: 'HR-001', pass: 'HrAdmin#2026' },
  { label: 'Outlet Manager', code: 'MGR-001', pass: 'Manager#2026' },
  { label: 'Karyawan HO (Anda)', code: 'EMP-171', pass: '123456' },
];

function AuthIllustration({ view }: { view: AuthView }) {
  if (view === 'SIGNUP_LOCATION') {
    return (
      <svg viewBox="0 0 220 130" className="w-44 h-28 mx-auto">
        <defs>
          <linearGradient id="gLoc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <path d="M25 100 L70 78 L115 95 L165 75 L195 95 L195 118 L25 118 Z" fill="url(#gLoc)" fillOpacity="0.18" />
        <circle cx="110" cy="54" r="32" fill="url(#gLoc)" fillOpacity="0.22" />
        <path
          d="M110 20 C93 20 80 33 80 50 C80 71 110 98 110 98 C110 98 140 71 140 50 C140 33 127 20 110 20 Z"
          fill="url(#gLoc)"
        />
        <circle cx="110" cy="50" r="11" fill="#FFFFFF" />
        <circle cx="54" cy="46" r="6" fill="#38BDF8" fillOpacity="0.7" />
        <circle cx="166" cy="44" r="6" fill="#10B981" fillOpacity="0.7" />
      </svg>
    );
  }
  if (view === 'OTP_VERIFY') {
    return (
      <svg viewBox="0 0 220 130" className="w-44 h-28 mx-auto">
        <defs>
          <linearGradient id="gOtp" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <rect x="46" y="24" width="128" height="76" rx="12" fill="url(#gOtp)" fillOpacity="0.2" stroke="#38BDF8" strokeWidth="2" />
        <rect x="64" y="42" width="92" height="16" rx="6" fill="#FFFFFF" fillOpacity="0.7" />
        <circle cx="80" cy="50" r="3" fill="#0A1628" />
        <circle cx="96" cy="50" r="3" fill="#0A1628" />
        <circle cx="112" cy="50" r="3" fill="#0A1628" />
        <circle cx="128" cy="50" r="3" fill="#0A1628" />
        <rect x="76" y="68" width="68" height="16" rx="8" fill="url(#gOtp)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 220 130" className="w-44 h-28 mx-auto">
      <defs>
        <linearGradient id="gAuth" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <circle cx="110" cy="64" r="46" fill="url(#gAuth)" fillOpacity="0.16" />
      <rect x="78" y="24" width="64" height="84" rx="14" fill="url(#gAuth)" fillOpacity="0.24" stroke="#38BDF8" strokeWidth="1.5" />
      <circle cx="110" cy="56" r="16" fill="url(#gAuth)" />
      <path d="M103 56 L108 61 L118 51" stroke="#FFFFFF" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="92" y="82" width="36" height="6" rx="3" fill="#38BDF8" fillOpacity="0.7" />
      <circle cx="164" cy="40" r="10" fill="#10B981" fillOpacity="0.3" />
      <circle cx="56" cy="86" r="8" fill="#38BDF8" fillOpacity="0.3" />
    </svg>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect');
  const requiredRole = searchParams.get('required');
  const initialView =
    searchParams.get('view') === 'signup' || searchParams.get('view') === 'company-signup'
      ? 'COMPANY_SIGNUP'
      : 'LOGIN';

  const [view, setView] = useState<AuthView>(initialView);
  const [deviceId, setDeviceId] = useState('Memuat...');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [showPin, setShowPin] = useState(false);

  // Login fields
  const [nik, setNik] = useState('HR-001');
  const [companyCode, setCompanyCode] = useState('INARA-2026');
  const [pin, setPin] = useState('HrAdmin#2026');

  // Sign Up Multi-Step fields
  const [selectedCity, setSelectedCity] = useState('Jakarta');
  const [joinCode, setJoinCode] = useState('HQHO-8821');
  const [fullName, setFullName] = useState('');
  const [newNik, setNewNik] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [phone, setPhone] = useState('');
  const [pdpAccepted, setPdpAccepted] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['8', '4', '2', '1']);
  const [otpSeconds, setOtpSeconds] = useState(80);

  // Company Sign Up fields
  const [compName, setCompName] = useState('');
  const [compCity, setCompCity] = useState('Jakarta');
  const [compPlan, setCompPlan] = useState<'TRIAL' | 'PRO' | 'ENTERPRISE'>('TRIAL');
  const [compAdminName, setCompAdminName] = useState('');
  const [compAdminEmail, setCompAdminEmail] = useState('');
  const [compAdminPhone, setCompAdminPhone] = useState('');
  const [compAdminPin, setCompAdminPin] = useState('');
  const [compResult, setCompResult] = useState<{
    companyName: string;
    hrCode: string;
    inviteCode: string;
    joinCode: string;
  } | null>(null);

  useEffect(() => {
    getPersistentDeviceId().then(setDeviceId);
  }, []);

  useEffect(() => {
    if (view !== 'OTP_VERIFY' || otpSeconds <= 0) return;
    const t = setInterval(() => setOtpSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [view, otpSeconds]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'LOGIN_NIK', employeeCode: nik, pin, deviceId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Login gagal.' });
      } else {
        localStorage.setItem('hikami_active_employee_id', data.employee.id);
        setStatusMsg({ type: 'ok', text: `Selamat datang, ${data.employee.full_name}! Mengarahkan...` });
        setTimeout(() => {
          const target =
            redirectPath ||
            (data.employee.role === 'PLATFORM_OWNER'
              ? '/platform-admin'
              : data.employee.role === 'HR_ADMIN'
              ? '/admin/live'
              : data.employee.role === 'OUTLET_MANAGER'
              ? '/manager'
              : '/app');
          window.location.assign(target);
        }, 300);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SIGNUP_WITH_JOIN_CODE',
          joinCode,
          fullName,
          employeeCode: newNik,
          pin: newPin,
          phone,
          pdpAccepted,
          deviceId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error });
      } else {
        setStatusMsg({
          type: 'ok',
          text: `Akun ${data.employee.full_name} terdaftar di ${data.outletName}. Menunggu ACC HR Admin.`,
        });
        setView('LOGIN');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCompanySignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SIGNUP_COMPANY',
          companyName: compName,
          city: compCity,
          plan: compPlan,
          adminName: compAdminName,
          adminEmail: compAdminEmail,
          adminPhone: compAdminPhone,
          adminPin: compAdminPin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Gagal mendaftarkan perusahaan.' });
      } else {
        setCompResult({
          companyName: data.company.name,
          hrCode: data.hrCode,
          inviteCode: data.inviteCode,
          joinCode: data.joinCode,
        });
        setNik(data.hrCode);
        setCompanyCode(data.inviteCode);
        setPin(compAdminPin || 'HrAdmin#2026');
        setStatusMsg({ type: 'ok', text: data.message });
      }
    } finally {
      setLoading(false);
    }
  }

  const title =
    view === 'LOGIN'
      ? 'Log In'
      : view === 'COMPANY_SIGNUP'
      ? 'Daftar Perusahaan Baru'
      : view === 'SIGNUP_LOCATION'
      ? 'Pilih Lokasi Unit'
      : view === 'SIGNUP_FORM'
      ? 'Sign Up'
      : 'Verifikasi Nomor HP';

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      {requiredRole && (
        <div className="mb-4 rounded-2xl p-3.5 bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-300 text-xs font-semibold">
          Akses dibatasi: Login dengan akun <strong>{requiredRole.replace(/_/g, ' ')}</strong> untuk membuka{' '}
          <code>{redirectPath}</code>.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Desktop Split-Screen Showcase (Hidden on Mobile) */}
        <section
          aria-label="Informasi Platform Hikami People"
          className="hidden lg:flex lg:col-span-7 flex-col justify-between rounded-2xl p-8 glass-card text-light-on-surface relative overflow-hidden"
        >
          <div className="space-y-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-container text-on-emerald-container text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              INARA GROUP • CONNECTED WORKSPACE
            </span>

            <div className="space-y-3">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-light-on-surface">
                Koneksikan HR, Manajer &amp; Karyawan di{' '}
                <span className="text-light-secondary">Hikami People</span>
              </h2>
              <p className="text-sm text-light-on-surface-variant leading-relaxed">
                Satu ekosistem humanis yang menyatukan presensi, jadwal kerja lintas unit, pengajuan cuti/lembur, hingga
                kalkulasi payroll secara transparan.
              </p>
            </div>

            <ul className="space-y-3 pt-1">
              {[
                'Presensi Biometrik, Liveness & Geofencing GPS/WI-FI',
                'E-Approval 2 Lapis untuk Cuti, Izin, Sakit & Lembur',
                'Payroll PPh 21 TER, BPJS & Ekspor Excel Live-Formula',
              ].map((item) => (
                <li key={item} className="flex items-center gap-3 text-[13px] font-medium text-light-on-surface">
                  <span className="w-6 h-6 rounded-full bg-emerald-container text-on-emerald-container flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-6">
            <div className="rounded-xl bg-light-surface-container-low/70 p-4 border border-white/80">
              <p className="text-2xl font-bold text-cobalt-brand tabular-nums">14 Unit</p>
              <p className="text-xs text-light-on-surface-variant mt-0.5">HO, Kitchen, Gudang &amp; Outlet F&amp;B</p>
            </div>
            <div className="rounded-xl bg-light-surface-container-low/70 p-4 border border-white/80">
              <p className="text-2xl font-bold text-light-secondary">Zero-Trust</p>
              <p className="text-xs text-light-on-surface-variant mt-0.5">Anti Fake-GPS &amp; Device Binding</p>
            </div>
          </div>
        </section>

        {/* Mobile & Desktop Auth Form Column */}
        <div className="w-full max-w-md mx-auto lg:max-w-none lg:col-span-5 flex flex-col">

      <div className="glass-card rounded-2xl p-6 sm:p-8 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-4">
        {/* Card Header (< Back + Title) */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (view === 'OTP_VERIFY') setView('SIGNUP_FORM');
              else if (view === 'SIGNUP_FORM') setView('SIGNUP_LOCATION');
              else setView('LOGIN');
            }}
            className={`p-2 rounded-lg btn-stitch-glass cursor-pointer ${view === 'LOGIN' ? 'opacity-0 pointer-events-none' : ''}`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="text-center">
            <h1 className="text-xl font-bold text-light-on-surface">{title}</h1>
            {view === 'LOGIN' && (
              <p className="text-xs text-light-on-surface-variant mt-0.5">Masuk ke ruang kerja HRIS &amp; Presensi Anda</p>
            )}
          </div>
          <span className="w-8" />
        </div>

        {/* Compact Illustration */}
        <div className="-my-2 scale-90">
          <AuthIllustration view={view} />
        </div>

        {statusMsg && (
          <div
            className={`rounded-2xl p-3 text-xs font-semibold border ${
              statusMsg.type === 'ok'
                ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-500'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {view === 'LOGIN' && (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold text-light-on-surface ml-0.5">User ID / NIK</label>
              <div className="mt-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg stitch-input focus-within:border-cobalt-brand transition">
                <User className="w-4 h-4 text-light-on-surface-variant shrink-0" />
                <input
                  value={nik}
                  onChange={(e) => setNik(e.target.value)}
                  required
                  placeholder="Masukkan User ID / NIK"
                  className="w-full bg-transparent text-xs font-medium text-light-on-surface focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-light-on-surface ml-0.5">Company Code</label>
              <div className="mt-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg stitch-input focus-within:border-cobalt-brand transition">
                <Building2 className="w-4 h-4 text-light-on-surface-variant shrink-0" />
                <input
                  value={companyCode}
                  onChange={(e) => setCompanyCode(e.target.value.toUpperCase())}
                  required
                  placeholder="INARA-2026"
                  className="w-full bg-transparent text-xs font-mono font-medium text-light-on-surface focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-light-on-surface ml-0.5">Password / PIN</label>
              <div className="mt-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg stitch-input focus-within:border-cobalt-brand transition">
                <Lock className="w-4 h-4 text-light-on-surface-variant shrink-0" />
                <input
                  type={showPin ? 'text' : 'password'}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  required
                  placeholder="Masukkan Password / PIN"
                  className="w-full bg-transparent text-xs font-medium text-light-on-surface focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label="Toggle Password Visibility"
                  className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg btn-stitch-primary font-semibold text-sm transition cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? 'Memverifikasi...' : 'Masuk ke Aplikasi'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-light-on-surface-variant pt-1">
              <span>Belum punya akun?</span>
              <button
                type="button"
                onClick={() => setView('SIGNUP_LOCATION')}
                className="font-semibold text-cobalt-brand hover:underline cursor-pointer"
              >
                Sign Up Karyawan
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => {
                  setCompResult(null);
                  setStatusMsg(null);
                  setView('COMPANY_SIGNUP');
                }}
                className="font-semibold text-light-secondary hover:underline cursor-pointer"
              >
                Daftar Perusahaan
              </button>
            </div>
          </form>
        )}

        {view === 'COMPANY_SIGNUP' && (
          <div className="space-y-3.5">
            {compResult ? (
              <div className="space-y-3 text-center">
                <div className="rounded-2xl p-4 bg-[#10B981]/10 border border-[#10B981]/30 space-y-2 text-xs">
                  <p className="font-extrabold text-[#10B981] text-sm">{compResult.companyName} Terdaftar!</p>
                  <p className="text-slate-600 dark:text-slate-300">
                    Status: <strong>PENDING APPROVAL</strong> (Menunggu ACC Platform Owner)
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div className="rounded-xl bg-white/60 dark:bg-white/5 p-2">
                      <p className="text-slate-500">Kode HR Admin</p>
                      <p className="font-mono font-black text-[#0EA5E9]">{compResult.hrCode}</p>
                    </div>
                    <div className="rounded-xl bg-white/60 dark:bg-white/5 p-2">
                      <p className="text-slate-500">Company Code</p>
                      <p className="font-mono font-black text-[#10B981]">{compResult.inviteCode}</p>
                    </div>
                    <div className="rounded-xl bg-white/60 dark:bg-white/5 p-2">
                      <p className="text-slate-500">Join Code HQ</p>
                      <p className="font-mono font-black text-amber-500">{compResult.joinCode}</p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setView('LOGIN')}
                    className="py-3 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-white font-extrabold text-xs cursor-pointer"
                  >
                    Ke Halaman Login
                  </button>
                  <a
                    href="/platform-admin"
                    className="py-3 rounded-2xl liquid-glass-subtle font-bold text-xs flex items-center justify-center"
                  >
                    Cek Platform Admin
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCompanySignup} className="space-y-3">
                <div className="text-center">
                  <p className="text-sm font-extrabold text-[#10B981]">Daftarkan Perusahaan Anda</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Buat workspace HRIS, unit Head Office &amp; akun HR Admin dalam 1 langkah
                  </p>
                </div>
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl liquid-glass-subtle">
                  <Building2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  <input
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    required
                    placeholder="Nama Perusahaan / Brand (cth: PT Maju Bersama)"
                    className="w-full bg-transparent text-xs font-semibold focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={compCity}
                    onChange={(e) => setCompCity(e.target.value)}
                    className="px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-bold"
                  >
                    <option value="Jakarta">Jakarta (WIB)</option>
                    <option value="Bandung">Bandung (WIB)</option>
                    <option value="Surabaya">Surabaya (WIB)</option>
                    <option value="Bali">Bali (WITA)</option>
                    <option value="Makassar">Makassar (WITA)</option>
                  </select>
                  <select
                    value={compPlan}
                    onChange={(e) => setCompPlan(e.target.value as 'TRIAL' | 'PRO' | 'ENTERPRISE')}
                    className="px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-bold"
                  >
                    <option value="TRIAL">Trial (50 Staf)</option>
                    <option value="PRO">Pro (100 Staf)</option>
                    <option value="ENTERPRISE">Enterprise (250 Staf)</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl liquid-glass-subtle">
                  <User className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <input
                    value={compAdminName}
                    onChange={(e) => setCompAdminName(e.target.value)}
                    required
                    placeholder="Nama Lengkap HR / Owner"
                    className="w-full bg-transparent text-xs font-semibold focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="email"
                    value={compAdminEmail}
                    onChange={(e) => setCompAdminEmail(e.target.value)}
                    required
                    placeholder="Email HR / Kantor"
                    className="px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs"
                  />
                  <input
                    value={compAdminPhone}
                    onChange={(e) => setCompAdminPhone(e.target.value)}
                    required
                    placeholder="No. WA (0812...)"
                    className="px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs"
                  />
                </div>
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl liquid-glass-subtle">
                  <Lock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <input
                    type="password"
                    value={compAdminPin}
                    onChange={(e) => setCompAdminPin(e.target.value)}
                    required
                    placeholder="Buat Password HR Admin"
                    className="w-full bg-transparent text-xs focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white font-extrabold text-sm shadow-lg cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Mendaftarkan...' : 'Daftarkan Perusahaan'}
                </button>
              </form>
            )}
          </div>
        )}

        {view === 'SIGNUP_LOCATION' && (
          <div className="space-y-3.5">
            <div className="text-center">
              <p className="text-sm font-extrabold text-[#0EA5E9] dark:text-[#38BDF8]">Welcome To HIKAMI PEOPLE!</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">Pilih wilayah dan Outlet Join Code Anda</p>
            </div>
            <div>
              <label className="text-[11px] font-bold ml-1">Wilayah / Kota</label>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="mt-1 w-full px-4 py-3 rounded-2xl liquid-glass-subtle text-xs font-bold"
              >
                <option value="Jakarta">Jakarta (WIB)</option>
                <option value="Tangerang">Tangerang Selatan (WIB)</option>
                <option value="Bali">Bali — Seminyak (WITA)</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold ml-1">Unit / Outlet Join Code</label>
              <div className="mt-1 flex items-center gap-2 px-4 py-3 rounded-2xl liquid-glass-subtle">
                <MapPin className="w-4 h-4 text-[#10B981]" />
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="HQHO-8821"
                  className="w-full bg-transparent text-xs font-mono font-bold focus:outline-none"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setView('SIGNUP_FORM')}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-white font-extrabold text-sm shadow-lg cursor-pointer"
            >
              Next
            </button>
          </div>
        )}

        {view === 'SIGNUP_FORM' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl liquid-glass-subtle">
              <User className="w-4 h-4 text-[#38BDF8]" />
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Nama Lengkap"
                className="w-full bg-transparent text-xs font-semibold focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={newNik}
                onChange={(e) => setNewNik(e.target.value.toUpperCase())}
                placeholder="NIK (EMP-205)"
                className="px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-mono font-bold"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="No. HP (0812...)"
                className="px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs"
              />
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl liquid-glass-subtle">
              <Lock className="w-4 h-4 text-[#38BDF8]" />
              <input
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Password"
                className="w-full bg-transparent text-xs focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl liquid-glass-subtle">
              <Lock className="w-4 h-4 text-[#38BDF8]" />
              <input
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Confirm Password"
                className="w-full bg-transparent text-xs focus:outline-none"
              />
            </div>
            <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pdpAccepted}
                onChange={(e) => setPdpAccepted(e.target.checked)}
                className="mt-0.5 accent-[#10B981]"
              />
              <span>Setuju pemrosesan biometrik &amp; Device Binding sesuai UU PDP.</span>
            </label>
            <button
              type="button"
              onClick={() => {
                if (!fullName || !newPin || newPin !== confirmPin || !pdpAccepted) {
                  setStatusMsg({ type: 'err', text: 'Lengkapi data, samakan password, dan centang persetujuan UU PDP.' });
                  return;
                }
                setStatusMsg(null);
                setOtpSeconds(80);
                setView('OTP_VERIFY');
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-white font-extrabold text-sm shadow-lg cursor-pointer"
            >
              Next
            </button>
          </div>
        )}

        {view === 'OTP_VERIFY' && (
          <form onSubmit={handleCompleteSignup} className="space-y-4 text-center">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Kode verifikasi dikirim ke <strong>{phone || '0812-xxxx-xxxx'}</strong>
            </p>
            <div className="flex justify-center gap-2.5">
              {otpDigits.map((d, idx) => (
                <input
                  key={idx}
                  maxLength={1}
                  value={d}
                  onChange={(e) => {
                    const next = [...otpDigits];
                    next[idx] = e.target.value;
                    setOtpDigits(next);
                  }}
                  className="w-12 h-12 rounded-2xl liquid-glass-subtle text-center text-base font-black focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                />
              ))}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Tidak menerima kode?{' '}
              <button type="button" onClick={() => setOtpSeconds(80)} className="text-rose-500 font-bold cursor-pointer">
                Resend Code
              </button>
              <span className="block font-mono font-bold mt-1">
                {Math.floor(otpSeconds / 60)}:{String(otpSeconds % 60).padStart(2, '0')} left
              </span>
            </p>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-white font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'Memverifikasi...' : 'Verify Now'}
            </button>
          </form>
        )}
        </div>

      {/* Integrated Demo Switcher + Device Binding Footer inside Card */}
      <div className="border-t border-slate-200/70 dark:border-white/10 pt-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold text-[#10B981]">
            <Smartphone className="w-3.5 h-3.5" />
            Device Binding: <code className="font-mono text-[10px]">{deviceId.slice(0, 14)}...</code>
          </span>
          <button
            type="button"
            onClick={() => setShowDemo((v) => !v)}
            className="font-bold text-[#0EA5E9] dark:text-[#38BDF8] flex items-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {showDemo ? 'Tutup Akun Demo' : 'Akun Uji Coba'}
          </button>
        </div>
        {showDemo && (
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.code}
                type="button"
                onClick={() => {
                  setView('LOGIN');
                  setNik(acc.code);
                  setPin(acc.pass);
                }}
                className="text-left p-2 rounded-xl liquid-glass-subtle text-[10px] cursor-pointer hover:border-[#10B981]/50 transition"
              >
                <p className="font-bold">{acc.label}</p>
                <p className="font-mono text-slate-600 dark:text-slate-400">
                  {acc.code} • {acc.pass}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
      </div>
      </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-br from-[#F0F7F4] via-[#F8FAFC] to-[#E6F4F1] dark:from-[#071516] dark:via-[#060E14] dark:to-[#07191D]"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed -top-28 left-1/3 w-[520px] h-[520px] rounded-full bg-[#10B981]/18 blur-[140px] -z-10"
      />
      <PortalNavbar subtitle="Autentikasi Zero-Trust & Onboarding" />
      <Suspense fallback={<div className="p-8 text-center text-xs text-slate-600 dark:text-slate-400">Memuat halaman login...</div>}>
        <LoginContent />
      </Suspense>
    </div>
  );
}
