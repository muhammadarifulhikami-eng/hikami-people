'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PortalNavbar } from '@/components/PortalNavbar';
import { ApplicantStage, JobApplicant, JobPosting } from '@/types/hikami';
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Search,
  Send,
  Sparkles,
  Upload,
  X,
  XCircle,
} from 'lucide-react';

const STAGE_STEPS: { key: ApplicantStage; label: string }[] = [
  { key: 'APPLIED', label: 'Lamaran Masuk' },
  { key: 'SCREENING', label: 'Screening' },
  { key: 'INTERVIEW_HR', label: 'Interview HR' },
  { key: 'INTERVIEW_USER', label: 'Interview User' },
  { key: 'TEST', label: 'Test' },
  { key: 'OFFERING', label: 'Offering' },
  { key: 'HIRED', label: 'Terima' },
];

function stageIndex(stage: ApplicantStage): number {
  const idx = STAGE_STEPS.findIndex((s) => s.key === stage);
  return idx >= 0 ? idx : 0;
}

export default function CareersPortalPage() {
  const [tab, setTab] = useState<'JOBS' | 'TRACKER'>('JOBS');
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [search, setSearch] = useState('');
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  // Apply modal state
  const [applyingJob, setApplyingJob] = useState<JobPosting | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [cvFilename, setCvFilename] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [age, setAge] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<JobApplicant | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  // Applicant tracker state
  const [trackQuery, setTrackQuery] = useState('');
  const [trackedApps, setTrackedApps] = useState<JobApplicant[]>([]);
  const [trackSearched, setTrackSearched] = useState(false);

  const loadJobs = useCallback(async () => {
    const res = await fetch('/api/recruitment', { cache: 'no-store' });
    const d = await res.json();
    const openJobs: JobPosting[] = (d.jobs || []).filter((j: JobPosting) => j.status === 'OPEN');
    setJobs(openJobs);
    if (openJobs.length > 0 && !expandedJobId) {
      setExpandedJobId(openJobs[0].id);
    }

    // Support deep link hash like #apply-growth-marketing-assistant-manager
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#apply-')) {
      const slug = window.location.hash.replace('#apply-', '');
      const matched = openJobs.find((j) => j.slug === slug);
      if (matched) {
        setExpandedJobId(matched.id);
        setApplyingJob(matched);
      }
    }
  }, [expandedJobId]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter(
      (j) =>
        !q ||
        j.title.toLowerCase().includes(q) ||
        j.department.toLowerCase().includes(q) ||
        j.outlet_name.toLowerCase().includes(q)
    );
  }, [jobs, search]);

  async function handleSubmitApply(e: React.FormEvent) {
    e.preventDefault();
    if (!applyingJob) return;
    setSubmitting(true);
    setFormErr(null);
    try {
      const res = await fetch('/api/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPLY_JOB',
          jobId: applyingJob.id,
          fullName,
          email,
          phone,
          cvFilename,
          portfolioUrl,
          coverLetter,
          age: age ? Number(age) : undefined,
          experienceYears: experienceYears ? Number(experienceYears) : undefined,
          distanceKm: distanceKm ? Number(distanceKm) : undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFormErr(d.error || 'Gagal mengirim lamaran.');
      } else {
        setSubmittedApp(d.applicant);
        setTrackQuery(d.applicant.tracking_code || d.applicant.email);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTrackLookup(overrideQuery?: string) {
    const q = (overrideQuery ?? trackQuery).trim();
    if (!q) return;
    setTrackQuery(q);
    const res = await fetch(`/api/recruitment?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
    const d = await res.json();
    setTrackedApps(d.applicants || []);
    setTrackSearched(true);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PortalNavbar subtitle="Career & Talent Recruitment Portal" />

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        {/* Hero Banner */}
        <section className="glass-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-container text-on-emerald-container text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              HIKAMI PEOPLE CAREERS • INARA GROUP
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-light-on-surface">
              Temukan Karir Terbaikmu Bersama Kami
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Lamar posisi impian Anda secara langsung dan pantau seluruh proses seleksi — mulai dari Screening HR,
              Tahap Uji, hingga Interview — secara transparan.
            </p>
          </div>
          <div className="flex gap-2 p-1.5 rounded-2xl glass-card shrink-0 self-start">
            <button
              onClick={() => setTab('JOBS')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === 'JOBS' ? 'bg-cobalt-brand text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Lowongan ({jobs.length})
            </button>
            <button
              onClick={() => setTab('TRACKER')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === 'TRACKER' ? 'bg-emerald-brand text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Portal Pelamar
            </button>
          </div>
        </section>

        {/* TAB 1: LOWONGAN KERJA */}
        {tab === 'JOBS' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl liquid-glass">
              <Search className="w-4 h-4 text-cobalt-brand" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama posisi, departemen, atau unit outlet..."
                className="w-full bg-transparent text-xs font-semibold focus:outline-none"
              />
            </div>

            {filteredJobs.length === 0 ? (
              <div className="liquid-glass rounded-3xl p-8 text-center text-xs text-slate-500">
                Belum ada lowongan aktif yang cocok dengan pencarian Anda.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredJobs.map((job) => {
                  const isExpanded = expandedJobId === job.id;
                  return (
                    <div key={job.id} className="liquid-glass rounded-3xl p-5 space-y-4 transition-all">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-cobalt-brand/15 text-cobalt-brand text-[10px] font-extrabold">
                              {job.department}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                              {job.employment_type.replace('_', ' ')} • {job.work_mode}
                            </span>
                          </div>
                          <h2 className="text-base sm:text-lg font-extrabold">{job.title}</h2>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-emerald-brand" />
                              {job.outlet_name}
                            </span>
                            <span className="flex items-center gap-1 font-bold text-emerald-brand">
                              <Briefcase className="w-3.5 h-3.5" />
                              {job.show_salary && job.salary_min && job.salary_max
                                ? `Rp ${job.salary_min.toLocaleString('id-ID')} – Rp ${job.salary_max.toLocaleString('id-ID')}`
                                : 'Gaji Kompetitif (Sesuai Kualifikasi)'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                            className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            Detail
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => {
                              setApplyingJob(job);
                              setSubmittedApp(null);
                              setFormErr(null);
                              if (typeof window !== 'undefined') {
                                window.location.hash = `apply-${job.slug}`;
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold shadow-md hover:opacity-95 cursor-pointer flex items-center gap-1.5"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Lamar Sekarang
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200/70 dark:border-white/10 text-xs">
                          <div className="space-y-1.5">
                            <p className="font-extrabold text-cobalt-brand">Deskripsi Pekerjaan (Jobdesk)</p>
                            <p className="whitespace-pre-line text-slate-600 dark:text-slate-300 leading-relaxed">
                              {job.jobdesk}
                            </p>
                          </div>
                          <div className="space-y-1.5">
                            <p className="font-extrabold text-emerald-brand">Kualifikasi &amp; Persyaratan</p>
                            <p className="whitespace-pre-line text-slate-600 dark:text-slate-300 leading-relaxed">
                              {job.requirements}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PORTAL PELAMAR (TRACKER DASHBOARD) */}
        {tab === 'TRACKER' && (
          <div className="space-y-5">
            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex-1 flex items-center gap-2 px-4 py-3 rounded-2xl liquid-glass-subtle">
                  <Search className="w-4 h-4 text-emerald-brand" />
                  <input
                    value={trackQuery}
                    onChange={(e) => setTrackQuery(e.target.value)}
                    placeholder="Masukkan Kode Lamaran (APL-2026-001) atau Email Anda..."
                    className="w-full bg-transparent text-xs font-semibold focus:outline-none"
                  />
                </div>
                <button
                  onClick={() => handleTrackLookup()}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold cursor-pointer"
                >
                  Cek Status Lamaran
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <span>Contoh cepat:</span>
                {['APL-2026-001', 'APL-2026-002', 'APL-2026-003'].map((code) => (
                  <button
                    key={code}
                    onClick={() => handleTrackLookup(code)}
                    className="px-2.5 py-0.5 rounded-full liquid-glass-subtle font-mono font-bold text-cobalt-brand cursor-pointer"
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {trackSearched && trackedApps.length === 0 && (
              <div className="liquid-glass rounded-3xl p-8 text-center text-xs text-slate-500">
                Lamaran tidak ditemukan. Pastikan Kode Lamaran atau Email yang Anda masukkan sudah benar.
              </div>
            )}

            {trackedApps.map((app) => {
              const currentIdx = stageIndex(app.stage);
              const isRejected = app.stage === 'REJECTED';
              return (
                <div key={app.id} className="liquid-glass rounded-3xl p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-mono font-bold text-cobalt-brand">
                        {app.tracking_code || app.id}
                      </span>
                      <h3 className="text-lg font-extrabold">{app.position_applied}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Pelamar: <strong>{app.full_name}</strong> ({app.email})
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                        isRejected
                          ? 'bg-rose-500/15 text-rose-500'
                          : app.stage === 'HIRED'
                          ? 'bg-emerald-brand/20 text-emerald-brand'
                          : 'bg-cobalt-brand/15 text-cobalt-brand'
                      }`}
                    >
                      {isRejected ? 'BELUM LOLOS' : STAGE_STEPS[currentIdx]?.label || app.stage}
                    </span>
                  </div>

                  {/* 7-Stage Visual Progress Stepper */}
                  {!isRejected ? (
                    <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                      {STAGE_STEPS.map((st, idx) => {
                        const done = idx < currentIdx || app.stage === 'HIRED';
                        const active = idx === currentIdx && app.stage !== 'HIRED';
                        return (
                          <div
                            key={st.key}
                            className={`rounded-2xl p-3 border text-center space-y-1 ${
                              done
                                ? 'bg-emerald-brand/15 border-[#10B981]/40 text-emerald-brand'
                                : active
                                ? 'bg-cobalt-brand/15 border-cobalt-brand/50 text-cobalt-brand'
                                : 'liquid-glass-subtle text-slate-400'
                            }`}
                          >
                            <div className="flex justify-center">
                              {done ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : active ? (
                                <Clock className="w-4 h-4 animate-pulse" />
                              ) : (
                                <span className="w-4 h-4 rounded-full border border-current inline-block text-[10px] leading-4">
                                  {idx + 1}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-bold leading-tight">{st.label}</p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-xs text-rose-500 font-semibold">
                      <XCircle className="w-5 h-5 shrink-0" />
                      <span>Terima kasih telah melamar. Saat ini Anda belum melanjutkan ke tahap berikutnya.</span>
                    </div>
                  )}

                  {/* Lampiran, Catatan HR & Jadwal */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-2xl p-3.5 liquid-glass-subtle space-y-1">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Lampiran Terkirim</p>
                      <p className="font-bold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-cobalt-brand" />
                        {app.cv_filename || 'CV_Pelamar.pdf'}
                      </p>
                      {app.portfolio_url && (
                        <a
                          href={app.portfolio_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-emerald-brand font-semibold inline-flex items-center gap-1 hover:underline"
                        >
                          Lihat Portofolio <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <div className="rounded-2xl p-3.5 liquid-glass-subtle space-y-1">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Jadwal Tahap Berikutnya</p>
                      <p className="font-bold flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-brand" />
                        {app.interview_schedule || 'Menunggu penjadwalan HR'}
                      </p>
                    </div>
                    <div className="rounded-2xl p-3.5 liquid-glass-subtle space-y-1">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Catatan Tim HR</p>
                      <p className="text-slate-600 dark:text-slate-300">
                        {app.hr_notes || 'Berkas sedang ditinjau oleh Tim Rekrutmen.'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Apply Modal */}
      {applyingJob && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-popover rounded-3xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-emerald-brand flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" /> {applyingJob.outlet_name}
                </p>
                <h3 className="text-lg font-extrabold">Lamar: {applyingJob.title}</h3>
              </div>
              <button
                onClick={() => setApplyingJob(null)}
                className="p-2 rounded-full liquid-glass-subtle cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedApp ? (
              <div className="space-y-4 text-center py-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-brand mx-auto" />
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold">Lamaran Berhasil Dikirim!</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Simpan kode pelacakan berikut untuk memantau tahap Screening, Tahap Uji, dan Interview Anda:
                  </p>
                </div>
                <div className="inline-block px-5 py-2.5 rounded-2xl bg-emerald-brand/15 border border-[#10B981]/40 font-mono text-lg font-black text-emerald-brand">
                  {submittedApp.tracking_code}
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => {
                      const code = submittedApp.tracking_code || submittedApp.email;
                      setApplyingJob(null);
                      setTab('TRACKER');
                      handleTrackLookup(code);
                    }}
                    className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold cursor-pointer"
                  >
                    Buka Portal Pelamar Saya
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitApply} className="space-y-3">
                {formErr && (
                  <div className="p-3 rounded-2xl bg-rose-500/15 text-rose-500 text-xs font-bold">{formErr}</div>
                )}
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="Nama Lengkap Sesuai KTP *"
                  className="w-full px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-semibold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="Email Aktif *"
                    className="px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs"
                  />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="No. WhatsApp *"
                    className="px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 ml-1">Usia (Thn)</label>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="24"
                      className="mt-0.5 w-full px-3.5 py-2 rounded-2xl liquid-glass-subtle text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 ml-1">Pengalaman (Thn)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      placeholder="2.5"
                      className="mt-0.5 w-full px-3.5 py-2 rounded-2xl liquid-glass-subtle text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 ml-1">Jarak (Km)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(e.target.value)}
                      placeholder="3"
                      className="mt-0.5 w-full px-3.5 py-2 rounded-2xl liquid-glass-subtle text-xs font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 ml-1">
                    Lampiran CV / Resume (PDF/DOCX)
                  </label>
                  <label className="mt-1 flex items-center justify-between px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs cursor-pointer">
                    <span className="flex items-center gap-2 font-semibold truncate">
                      <Upload className="w-4 h-4 text-cobalt-brand" />
                      {cvFilename || 'Pilih file CV Anda...'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setCvFilename(f.name);
                      }}
                    />
                  </label>
                </div>
                <input
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="Link Portofolio / LinkedIn (opsional)"
                  className="w-full px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs"
                />
                <textarea
                  rows={3}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Ceritakan singkat pengalaman Anda yang relevan..."
                  className="w-full px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Mengirim Lamaran...' : 'Kirim Lamaran Sekarang'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
