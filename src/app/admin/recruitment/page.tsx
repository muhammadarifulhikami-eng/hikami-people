'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PortalNavbar } from '@/components/PortalNavbar';
import { AdminSidebar } from '@/components/AdminSidebar';
import { downloadApplicantCvPdf } from '@/lib/exportUtils';
import { ApplicantStage, JobApplicant, JobPosting, Outlet } from '@/types/hikami';
import {
  Bell,
  Briefcase,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  MessageCircle,
  Plus,
  Printer,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

const STAGES: { key: ApplicantStage; label: string; color: string }[] = [
  { key: 'APPLIED', label: 'Lamaran Masuk', color: 'bg-slate-500/15 text-slate-600 dark:text-slate-300' },
  { key: 'SCREENING', label: 'Screening', color: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
  { key: 'INTERVIEW_HR', label: 'Interview HR', color: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  { key: 'INTERVIEW_USER', label: 'Interview User', color: 'bg-orange-500/15 text-orange-600 dark:text-orange-300' },
  { key: 'TEST', label: 'Test', color: 'bg-violet-500/15 text-violet-600 dark:text-violet-300' },
  { key: 'OFFERING', label: 'Offering', color: 'bg-teal-500/15 text-teal-600 dark:text-teal-300' },
  { key: 'HIRED', label: 'Terima', color: 'bg-[#10B981]/20 text-[#10B981]' },
  { key: 'REJECTED', label: 'Tolak', color: 'bg-rose-500/15 text-rose-500' },
];

function RecruitmentContent() {
  const searchParams = useSearchParams();
  const focusApplicantId = searchParams.get('applicantId');

  const [tab, setTab] = useState<'PIPELINE' | 'JOBS'>('PIPELINE');
  const [pipelineView, setPipelineView] = useState<'LIST' | 'KANBAN'>('LIST');
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applicants, setApplicants] = useState<JobApplicant[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [stageFilter, setStageFilter] = useState<'ALL' | ApplicantStage>('ALL');
  const [toast, setToast] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Create job form
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Outlet F&B Operations');
  const [outletId, setOutletId] = useState('out-hq-ho');
  const [employmentType, setEmploymentType] = useState<'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP'>('FULL_TIME');
  const [workMode, setWorkMode] = useState<'ONSITE' | 'HYBRID' | 'REMOTE'>('ONSITE');
  const [jobdesk, setJobdesk] = useState('');
  const [requirements, setRequirements] = useState('');
  const [showSalary, setShowSalary] = useState(true);
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');

  // Inline note/schedule & Stage Modal state
  const [todayISO, setTodayISO] = useState('');
  const [previewCv, setPreviewCv] = useState<{ ap: JobApplicant; aiScore: number; aiInsight: string } | null>(null);
  const [stageModal, setStageModal] = useState<JobApplicant | null>(null);
  const [modalStage, setModalStage] = useState<ApplicantStage>('SCREENING');
  const [modalDate, setModalDate] = useState('');
  const [modalTime, setModalTime] = useState('10:00');
  const [modalInterviewer, setModalInterviewer] = useState('');
  const [modalNotes, setModalNotes] = useState('');
  const [modalRejectionReason, setModalRejectionReason] = useState('');
  const [modalErr, setModalErr] = useState<string | null>(null);
  const [modalSaving, setModalSaving] = useState(false);

  // AI Screening Assistant state
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiPosition, setAiPosition] = useState('ALL');
  const [aiPriority, setAiPriority] = useState<'BALANCED' | 'EXPERIENCE' | 'DISTANCE' | 'CONSISTENCY'>('BALANCED');
  const [aiMinAge, setAiMinAge] = useState(20);
  const [aiMaxAge, setAiMaxAge] = useState(32);
  const [aiMaxDist, setAiMaxDist] = useState(25);

  const loadData = useCallback(async () => {
    const tIso = new Date().toISOString().slice(0, 10);
    setTodayISO(tIso);
    const res = await fetch('/api/recruitment', { cache: 'no-store' });
    const d = await res.json();
    setJobs(d.jobs || []);
    const apps: JobApplicant[] = d.applicants || [];
    setApplicants(apps);
    setOutlets(d.outlets || []);
    if (focusApplicantId) {
      const target = apps.find((a) => a.id === focusApplicantId);
      if (target) {
        setStageModal(target);
        setModalStage(target.stage);
        setModalDate(target.interview_date || tIso);
        setModalTime(target.interview_time || '10:00');
        setModalInterviewer(target.interviewer_name || '');
        setModalNotes(target.hr_notes || '');
        setModalRejectionReason('');
        setModalErr(null);
      }
    }
  }, [focusApplicantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/recruitment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CREATE_JOB',
        title,
        department,
        outletId,
        employmentType,
        workMode,
        jobdesk,
        requirements,
        showSalary,
        salaryMin: showSalary && salaryMin ? Number(salaryMin) : null,
        salaryMax: showSalary && salaryMax ? Number(salaryMax) : null,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setTitle('');
      setJobdesk('');
      setRequirements('');
      setSalaryMin('');
      setSalaryMax('');
      await loadData();
      notify(`Lowongan "${d.job.title}" dipublikasikan ke Portal Karir!`);
    }
  }

  async function toggleJobStatus(jobId: string) {
    await fetch('/api/recruitment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_JOB_STATUS', jobId }),
    });
    await loadData();
  }

  function openStageModal(ap: JobApplicant, presetStage?: ApplicantStage) {
    setStageModal(ap);
    setModalStage(presetStage || ap.stage);
    setModalDate(ap.interview_date || todayISO || '');
    setModalTime(ap.interview_time || '10:00');
    setModalInterviewer(ap.interviewer_name || '');
    setModalNotes(ap.hr_notes || '');
    setModalRejectionReason('');
    setModalErr(null);
  }

  async function submitStageModal(e: React.FormEvent) {
    e.preventDefault();
    if (!stageModal) return;
    setModalErr(null);
    const needsSchedule = modalStage === 'INTERVIEW_HR' || modalStage === 'INTERVIEW_USER' || modalStage === 'TEST';
    if (needsSchedule && (!modalDate || !modalTime)) {
      setModalErr('Tanggal dan jam jadwal wajib diisi agar masuk ke Reminder Hari Ini.');
      return;
    }
    if (modalStage === 'REJECTED' && modalRejectionReason.trim().length < 5) {
      setModalErr('Isi alasan penolakan singkat (minimal 5 karakter) untuk arsip HR.');
      return;
    }
    setModalSaving(true);
    try {
      const res = await fetch('/api/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_APPLICANT',
          id: stageModal.id,
          stage: modalStage,
          hrNotes: modalNotes,
          rejectionReason: modalStage === 'REJECTED' ? modalRejectionReason.trim() : undefined,
          interviewDate: modalDate,
          interviewTime: modalTime,
          interviewerName: modalInterviewer,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setModalErr(d.error || 'Gagal memperbarui tahap kandidat.');
      } else {
        setStageModal(null);
        await loadData();
        notify(
          modalStage === 'HIRED'
            ? `${stageModal.full_name} resmi DITERIMA dan otomatis masuk ke Database Karyawan!`
            : `Tahap & jadwal ${stageModal.full_name} berhasil diperbarui.`
        );
      }
    } finally {
      setModalSaving(false);
    }
  }

  function downloadIcsReminder(ap: JobApplicant) {
    const dt = (ap.interview_date || todayISO || '2026-12-07').replace(/-/g, '');
    const tm = (ap.interview_time || '10:00').replace(':', '') + '00';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Hikami People//Recruitment Reminder//ID',
      'BEGIN:VEVENT',
      `UID:${ap.id}@hikamipeople.id`,
      `DTSTART;TZID=Asia/Jakarta:${dt}T${tm}`,
      `SUMMARY:${ap.stage} - ${ap.full_name} (${ap.position_applied})`,
      `DESCRIPTION:Interviewer: ${ap.interviewer_name || 'Tim HR'} | Catatan: ${ap.hr_notes || '-'}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Reminder_${ap.full_name.replace(/\s+/g, '_')}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function printCvSheet(ap: JobApplicant, aiScore: number, aiInsight: string) {
    const cv = ap.cv_profile;
    const win = window.open('', '_blank', 'width=900,height=1000');
    if (!win) return;
    const historyHtml = (cv?.work_history || [])
      .map(
        (w) => `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px;">
            <span>${w.role} — ${w.company}</span>
            <span style="color:#64748b;font-weight:500;">${w.period}</span>
          </div>
          <p style="margin:3px 0 0;font-size:12px;color:#334155;">${w.highlights}</p>
        </div>`
      )
      .join('');
    win.document.write(`
      <html><head><title>CV - ${ap.full_name}</title>
      <style>
        body{font-family:Segoe UI,Arial,sans-serif;margin:28px;color:#0f172a;line-height:1.45;}
        .hdr{background:#0a1628;color:#fff;padding:18px 22px;border-radius:10px;margin-bottom:16px;}
        .sec{margin-bottom:14px;}
        .sec h3{font-size:12px;letter-spacing:.06em;color:#0284c7;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin:0 0 8px;}
        .box{background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;margin-top:16px;}
        .line{border-bottom:1px solid #94a3b8;height:22px;margin-bottom:4px;}
      </style></head><body>
        <div class="hdr">
          <div style="font-size:11px;color:#34d399;font-weight:700;">HIKAMI PEOPLE — CURRICULUM VITAE & LEMBAR INTERVIEW</div>
          <h1 style="margin:4px 0;font-size:22px;">${ap.full_name}</h1>
          <div style="font-size:12px;color:#cbd5e1;">Posisi: ${ap.position_applied} | Kode: ${ap.tracking_code || ap.id} | Tahap: ${ap.stage}</div>
        </div>
        <div class="sec" style="font-size:12px;background:#f0fdfa;padding:10px 14px;border-radius:8px;">
          <strong>Email:</strong> ${ap.email} &nbsp;|&nbsp; <strong>HP/WA:</strong> ${ap.phone} &nbsp;|&nbsp; <strong>Usia:</strong> ${ap.age ?? '-'} thn &nbsp;|&nbsp; <strong>Pengalaman:</strong> ${ap.experience_years ?? 0} thn<br/>
          <strong>Domisili:</strong> ${cv?.address || '-'} (Jarak: ${ap.distance_km ?? '-'} km) &nbsp;|&nbsp; <strong>Konsistensi Kerja:</strong> ${ap.work_consistency_score ?? 85}%
        </div>
        <div class="sec"><h3>RINGKASAN PROFIL</h3><p style="font-size:12.5px;margin:0;">${cv?.summary || ap.cover_letter || '-'}</p>
        <p style="font-size:12px;color:#059669;font-weight:700;margin-top:6px;">AI Screening Score: ${aiScore}/100${aiInsight ? ` — ${aiInsight}` : ''}</p></div>
        <div class="sec"><h3>RIWAYAT PENGALAMAN KERJA</h3>${historyHtml || '<p style="font-size:12px;">-</p>'}</div>
        <div class="sec"><h3>PENDIDIKAN, SERTIFIKASI & KEAHLIAN</h3>
          <p style="font-size:12px;margin:2px 0;"><strong>Pendidikan:</strong> ${cv?.education || '-'}</p>
          <p style="font-size:12px;margin:2px 0;"><strong>Sertifikasi:</strong> ${(cv?.certifications || []).join(', ') || '-'}</p>
          <p style="font-size:12px;margin:2px 0;"><strong>Keahlian:</strong> ${(ap.skills || []).join(' • ') || '-'}</p>
        </div>
        <div class="box">
          <strong style="font-size:12px;">LEMBAR PENILAIAN INTERVIEWER (MANAJER / HR)</strong>
          <div style="font-size:11.5px;margin:4px 0 8px;">Jadwal: ${ap.interview_schedule || '-'} | Interviewer: ${ap.interviewer_name || '.......................'}</div>
          <div class="line"></div><div class="line"></div><div class="line"></div>
          <div style="font-size:11.5px;margin-top:8px;">Keputusan: [ ] Lanjut &nbsp;&nbsp; [ ] Cadangan &nbsp;&nbsp; [ ] Tolak &nbsp;&nbsp;&nbsp;&nbsp; TTD: ..........................</div>
        </div>
      </body></html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  async function handleBatchShortlist(ids: string[], targetStage: ApplicantStage) {
    const res = await fetch('/api/recruitment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'BATCH_SHORTLIST', applicantIds: ids, stage: targetStage }),
    });
    const d = await res.json();
    if (res.ok) {
      await loadData();
      notify(`AI Screening: ${d.updated} kandidat teratas otomatis diloloskan ke tahap ${targetStage}!`);
    }
  }

  const uniquePositions = useMemo(
    () => Array.from(new Set(applicants.map((a) => a.position_applied))),
    [applicants]
  );

  const aiFilteredBase = useMemo(
    () =>
      applicants.filter((a) => {
        const matchPos = aiPosition === 'ALL' || a.position_applied === aiPosition;
        const matchDist = !aiEnabled || (a.distance_km ?? 5) <= aiMaxDist;
        return matchPos && matchDist;
      }),
    [applicants, aiPosition, aiEnabled, aiMaxDist]
  );

  const scoredApplicants = useMemo(() => {
    const computeScore = (ap: JobApplicant) => {
      const exp = ap.experience_years ?? 1;
      const age = ap.age ?? 24;
      const dist = ap.distance_km ?? 5;
      const cons = ap.work_consistency_score ?? 80;

      const expScore = Math.min(100, (exp / 4.5) * 100);
      const distScore = Math.max(0, Math.min(100, 100 - (dist / 15) * 85));
      const ageScore = age >= aiMinAge && age <= aiMaxAge ? 100 : Math.max(35, 100 - Math.abs(age - (aiMinAge + aiMaxAge) / 2) * 10);
      const consScore = cons;

      const weights =
        aiPriority === 'EXPERIENCE'
          ? { exp: 0.5, dist: 0.15, age: 0.15, cons: 0.2 }
          : aiPriority === 'DISTANCE'
          ? { exp: 0.2, dist: 0.5, age: 0.1, cons: 0.2 }
          : aiPriority === 'CONSISTENCY'
          ? { exp: 0.2, dist: 0.15, age: 0.1, cons: 0.55 }
          : { exp: 0.35, dist: 0.25, age: 0.15, cons: 0.25 };

      const total = Math.round(
        expScore * weights.exp + distScore * weights.dist + ageScore * weights.age + consScore * weights.cons
      );

      const reasons: string[] = [];
      if (exp >= 3) reasons.push(`Pengalaman kuat (${exp} thn)`);
      if (dist <= 3.5) reasons.push(`Dekat outlet (${dist} km)`);
      if (cons >= 90) reasons.push(`Sangat konsisten (${cons}%)`);
      else if (cons < 70) reasons.push(`Riwayat pindah kerja cepat (${cons}%)`);
      if (age < aiMinAge || age > aiMaxAge) reasons.push(`Usia di luar target (${age} thn)`);

      return { ap, aiScore: total, reasons };
    };

    const base = aiFilteredBase.filter((a) => stageFilter === 'ALL' || a.stage === stageFilter);

    const mapped = base.map(computeScore);
    if (aiEnabled) {
      mapped.sort((x, y) => y.aiScore - x.aiScore);
    }
    return mapped;
  }, [aiFilteredBase, stageFilter, aiEnabled, aiPriority, aiMinAge, aiMaxAge]);

  return (
    <div className="min-h-screen flex flex-col">
      <PortalNavbar hideDesktopNav subtitle="Recruitment ATS & Career Portal Manager" />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-5 flex flex-col lg:flex-row gap-5">
        <AdminSidebar unitCount={outlets.length || 14} />

        <main className="flex-1 min-w-0 space-y-5">
          {/* Header */}
          <div className="liquid-glass rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-lg font-extrabold">Rekrutmen, Lowongan Kerja &amp; Pipeline Pelamar</h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Terbitkan lowongan, atur visibilitas gaji, dan kelola tahap Screening, Tahap Uji, hingga Interview.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setTab('JOBS')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Lowongan
              </button>
              <a
                href="/careers"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl liquid-glass-subtle text-xs font-bold flex items-center gap-1.5 text-[#0EA5E9]"
              >
                Buka Portal Karir <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <div className="flex gap-1 p-1 rounded-2xl frosted-glass">
                <button
                  onClick={() => setTab('PIPELINE')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                    tab === 'PIPELINE' ? 'bg-[#0EA5E9] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Pelamar ({applicants.length})
                </button>
                <button
                  onClick={() => setTab('JOBS')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                    tab === 'JOBS' ? 'bg-[#10B981] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Lowongan ({jobs.length})
                </button>
              </div>
            </div>
          </div>

          {toast && (
            <div className="rounded-2xl p-3 bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] text-xs font-bold">
              {toast}
            </div>
          )}

          {/* TAB 1: PIPELINE PELAMAR + REMINDER HARI INI + AI SCREENING */}
          {tab === 'PIPELINE' && (
            <div className="space-y-4">
              {/* Reminder Interview & Test Hari Ini */}
              {(() => {
                const todaySchedule = applicants.filter(
                  (a) =>
                    todayISO &&
                    a.interview_date === todayISO &&
                    (a.stage === 'INTERVIEW_HR' || a.stage === 'INTERVIEW_USER' || a.stage === 'TEST')
                );
                return (
                  <div className="liquid-glass rounded-3xl p-4 sm:p-5 border border-[#0EA5E9]/35 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-8 w-8 rounded-xl bg-[#0EA5E9]/15 text-[#0EA5E9] flex items-center justify-center">
                          <Bell className="w-4 h-4" />
                        </span>
                        <div>
                          <h2 className="text-sm font-extrabold">
                            Reminder Interview &amp; Test Hari Ini ({todaySchedule.length})
                          </h2>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            Terhubung langsung ke Dashboard HR &amp; Portal Pelamar. Kirim pengingat WhatsApp atau simpan ke kalender.
                          </p>
                        </div>
                      </div>
                    </div>
                    {todaySchedule.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Belum ada jadwal interview/test hari ini. Atur tanggal &amp; jam pada kartu pelamar di bawah.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {todaySchedule.map((iv) => {
                          const stageLabel = STAGES.find((s) => s.key === iv.stage)?.label || iv.stage;
                          const waPhone = iv.phone.replace(/^0/, '62').replace(/[^0-9]/g, '');
                          const waText = encodeURIComponent(
                            `Halo ${iv.full_name}, pengingat jadwal ${stageLabel} untuk posisi ${iv.position_applied} hari ini pukul ${iv.interview_time || '10:00'} WIB bersama ${iv.interviewer_name || 'Tim HR Inara Group'}.`
                          );
                          return (
                            <div key={iv.id} className="liquid-glass-subtle rounded-2xl p-3 space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-[#0EA5E9]">{iv.interview_time || '10:00'} WIB</span>
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-bold">
                                  {stageLabel}
                                </span>
                              </div>
                              <div>
                                <p className="font-extrabold">{iv.full_name}</p>
                                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                                  {iv.position_applied} • {iv.interviewer_name || 'Tim HR'}
                                </p>
                              </div>
                              <div className="flex gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => openStageModal(iv)}
                                  className="px-2.5 py-1.5 rounded-xl bg-[#0EA5E9] text-white text-[10px] font-extrabold cursor-pointer"
                                >
                                  Tindak
                                </button>
                                <a
                                  href={`https://wa.me/${waPhone}?text=${waText}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex-1 py-1.5 rounded-xl bg-[#10B981]/15 text-[#10B981] text-[10px] font-extrabold flex items-center justify-center gap-1"
                                >
                                  <MessageCircle className="w-3 h-3" /> WA
                                </a>
                                <button
                                  onClick={() => downloadIcsReminder(iv)}
                                  className="px-2.5 py-1.5 rounded-xl bg-[#0EA5E9]/15 text-[#0EA5E9] text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <Calendar className="w-3 h-3" /> .ics
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* AI Screening Assistant Panel */}
              <div className="liquid-glass rounded-3xl p-5 space-y-3 border border-[#10B981]/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#10B981] to-[#0EA5E9] text-white flex items-center justify-center">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-extrabold">AI Screening &amp; Peringkat Kandidat HR</h2>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Saring pelamar otomatis berdasarkan pengalaman, usia, jarak rumah ke outlet, &amp; konsistensi bekerja.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setAiPosition('Barista SuperCup');
                        setStageFilter('ALL');
                        setAiEnabled(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#0EA5E9]/15 text-[#0EA5E9] text-[11px] font-extrabold cursor-pointer"
                    >
                      Uji: 10 Pelamar Barista
                    </button>
                    {scoredApplicants.length >= 3 && (
                      <button
                        onClick={() =>
                          handleBatchShortlist(
                            scoredApplicants.slice(0, 3).map((x) => x.ap.id),
                            'TEST'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#10B981] text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        Loloskan Top 3 ke Tahap Uji
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 ml-1">Posisi Target</label>
                    <select
                      value={aiPosition}
                      onChange={(e) => setAiPosition(e.target.value)}
                      className="mt-0.5 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-bold"
                    >
                      <option value="ALL">Semua Posisi ({applicants.length})</option>
                      {uniquePositions.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 ml-1">Prioritas AI</label>
                    <select
                      value={aiPriority}
                      onChange={(e) => setAiPriority(e.target.value as typeof aiPriority)}
                      className="mt-0.5 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-bold"
                    >
                      <option value="BALANCED">Seimbang (Semua)</option>
                      <option value="EXPERIENCE">Pengalaman Terbanyak</option>
                      <option value="DISTANCE">Jarak Terdekat</option>
                      <option value="CONSISTENCY">Konsistensi Kerja</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 ml-1">Usia Min (Thn)</label>
                    <input
                      type="number"
                      value={aiMinAge}
                      onChange={(e) => setAiMinAge(Number(e.target.value) || 18)}
                      className="mt-0.5 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 ml-1">Usia Max (Thn)</label>
                    <input
                      type="number"
                      value={aiMaxAge}
                      onChange={(e) => setAiMaxAge(Number(e.target.value) || 40)}
                      className="mt-0.5 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 ml-1">Maks. Jarak: {aiMaxDist} km</label>
                    <input
                      type="range"
                      min={2}
                      max={25}
                      value={aiMaxDist}
                      onChange={(e) => setAiMaxDist(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[#10B981]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setStageFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    stageFilter === 'ALL' ? 'bg-[#0EA5E9] text-white' : 'liquid-glass-subtle'
                  }`}
                >
                  Semua ({aiFilteredBase.length})
                </button>
                {STAGES.map((st) => {
                  const count = aiFilteredBase.filter((a) => a.stage === st.key).length;
                  return (
                    <button
                      key={st.key}
                      onClick={() => setStageFilter(st.key)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        stageFilter === st.key ? 'bg-[#0EA5E9] text-white' : 'liquid-glass-subtle'
                      }`}
                    >
                      {st.label} ({count})
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1 p-1 rounded-xl frosted-glass text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPipelineView('LIST')}
                  className={`px-3 py-1 rounded-lg cursor-pointer ${
                    pipelineView === 'LIST' ? 'bg-[#0EA5E9] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Daftar
                </button>
                <button
                  type="button"
                  onClick={() => setPipelineView('KANBAN')}
                  className={`px-3 py-1 rounded-lg cursor-pointer ${
                    pipelineView === 'KANBAN' ? 'bg-[#10B981] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Kanban
                </button>
              </div>
              </div>

              {pipelineView === 'KANBAN' ? (
                <div className="overflow-x-auto pb-2">
                  <div className="grid grid-flow-col auto-cols-[260px] gap-3">
                    {STAGES.filter((s) => s.key !== 'APPLIED').map((col) => {
                      const colCards = aiFilteredBase.filter((a) =>
                        col.key === 'SCREENING' ? a.stage === 'SCREENING' || a.stage === 'APPLIED' : a.stage === col.key
                      );
                      return (
                        <div key={col.key} className="liquid-glass rounded-2xl p-3 space-y-2.5 h-fit">
                          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/70 dark:border-white/10">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${col.color}`}>
                              {col.label}
                            </span>
                            <span className="text-xs font-black text-slate-500">{colCards.length}</span>
                          </div>
                          {colCards.length === 0 ? (
                            <p className="text-[11px] text-slate-500 py-4 text-center">Kosong</p>
                          ) : (
                            colCards.map((ap) => (
                              <div key={ap.id} className="liquid-glass-subtle rounded-xl p-3 space-y-2 text-xs">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono text-[10px] text-[#0EA5E9] font-bold">
                                    {ap.tracking_code || ap.id}
                                  </span>
                                  <span className="text-[10px] font-bold text-[#10B981]">
                                    {ap.experience_years ?? 1} thn • {ap.distance_km ?? 4} km
                                  </span>
                                </div>
                                <p className="font-extrabold truncate">{ap.full_name}</p>
                                <p className="text-[11px] text-slate-500 truncate">{ap.position_applied}</p>
                                <div className="flex gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => openStageModal(ap)}
                                    className="flex-1 py-1.5 rounded-lg bg-[#0EA5E9] text-white text-[10px] font-extrabold cursor-pointer"
                                  >
                                    Tahap
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewCv({ ap, aiScore: 85, aiInsight: ap.hr_notes || '' })}
                                    className="px-2.5 py-1.5 rounded-lg liquid-glass text-[10px] font-bold cursor-pointer"
                                  >
                                    CV
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
              <div className="space-y-3">
                {scoredApplicants.map(({ ap, aiScore, reasons }, rankIdx) => {
                  const stageMeta = STAGES.find((s) => s.key === ap.stage) || STAGES[0];
                  const scoreColor =
                    aiScore >= 85
                      ? 'bg-[#10B981]/20 text-[#10B981] border-[#10B981]/40'
                      : aiScore >= 70
                      ? 'bg-[#0EA5E9]/20 text-[#0EA5E9] border-[#0EA5E9]/40'
                      : 'bg-amber-500/20 text-amber-500 border-amber-500/40';
                  return (
                    <div key={ap.id} className="liquid-glass rounded-3xl p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-lg bg-slate-900/10 dark:bg-white/10 text-[10px] font-black">
                              #{rankIdx + 1}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold ${scoreColor}`}>
                              AI Match: {aiScore}/100
                            </span>
                            <span className="font-mono text-[10px] font-bold text-[#0EA5E9]">
                              {ap.tracking_code || ap.id}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${stageMeta.color}`}>
                              {stageMeta.label}
                            </span>
                          </div>
                          <h3 className="text-base font-extrabold flex items-center gap-2">
                            <Users className="w-4 h-4 text-[#10B981]" />
                            {ap.full_name}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            Melamar: <strong>{ap.position_applied}</strong> • {ap.email} • {ap.phone}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="px-2.5 py-0.5 rounded-lg liquid-glass-subtle font-semibold">
                              Usia: <strong>{ap.age ?? 24} thn</strong>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg liquid-glass-subtle font-semibold">
                              Pengalaman: <strong>{ap.experience_years ?? 1} thn</strong>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg liquid-glass-subtle font-semibold inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#10B981]" />
                              Jarak: <strong>{ap.distance_km ?? 4} km</strong>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg liquid-glass-subtle font-semibold">
                              Konsistensi: <strong>{ap.work_consistency_score ?? 85}%</strong> ({ap.last_tenure_months ?? 18} bln)
                            </span>
                          </div>
                          {reasons.length > 0 && (
                            <p className="text-[11px] text-[#10B981] font-semibold">
                              AI Insight: {reasons.join(' • ')}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setPreviewCv({ ap, aiScore, aiInsight: reasons.join(' • ') })}
                              className="px-3 py-1.5 rounded-xl bg-[#0EA5E9]/15 text-[#0EA5E9] font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#0EA5E9]/25 transition"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Lihat &amp; Cetak CV ({ap.cv_filename || 'CV.pdf'})
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadApplicantCvPdf(ap, aiScore, reasons.join(' • '))}
                              className="px-2.5 py-1.5 rounded-xl liquid-glass-subtle font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 text-[#10B981]" />
                              PDF
                            </button>
                            {ap.portfolio_url && (
                              <a
                                href={ap.portfolio_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#10B981] hover:underline"
                              >
                                Portofolio <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {ap.interview_schedule ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0EA5E9]">
                              <Calendar className="w-3.5 h-3.5" />
                              Jadwal: {ap.interview_schedule}
                            </span>
                          ) : (
                            <span>{ap.hr_notes || 'Belum ada jadwal tercatat.'}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openStageModal(ap)}
                            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold cursor-pointer shadow-sm"
                          >
                            Update Tahap &amp; Jadwal
                          </button>
                          {ap.stage !== 'REJECTED' && ap.stage !== 'HIRED' && (
                            <button
                              type="button"
                              onClick={() => openStageModal(ap, 'REJECTED')}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 text-xs font-extrabold cursor-pointer"
                            >
                              Tolak
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          )}

          {/* TAB 2: BUAT & KELOLA LOWONGAN */}
          {tab === 'JOBS' && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <form onSubmit={handleCreateJob} className="lg:col-span-2 liquid-glass rounded-3xl p-5 space-y-3 h-fit">
                <h2 className="text-sm font-extrabold flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#10B981]" />
                  Buat Lowongan Pekerjaan Baru
                </h2>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="Nama Posisi / Job (cth: Social Media Specialist)"
                  className="w-full px-3.5 py-2.5 rounded-xl liquid-glass-subtle text-xs font-semibold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Departemen"
                    className="px-3.5 py-2.5 rounded-xl liquid-glass-subtle text-xs"
                  />
                  <select
                    value={outletId}
                    onChange={(e) => setOutletId(e.target.value)}
                    className="px-3 py-2.5 rounded-xl liquid-glass-subtle text-xs font-bold"
                  >
                    {outlets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.code} — {o.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value as typeof employmentType)}
                    className="px-3 py-2.5 rounded-xl liquid-glass-subtle text-xs font-bold"
                  >
                    <option value="FULL_TIME">Full Time</option>
                    <option value="PART_TIME">Part Time</option>
                    <option value="CONTRACT">Kontrak</option>
                    <option value="INTERNSHIP">Magang</option>
                  </select>
                  <select
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value as typeof workMode)}
                    className="px-3 py-2.5 rounded-xl liquid-glass-subtle text-xs font-bold"
                  >
                    <option value="ONSITE">On-Site</option>
                    <option value="HYBRID">Hybrid</option>
                    <option value="REMOTE">Remote</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={jobdesk}
                  onChange={(e) => setJobdesk(e.target.value)}
                  required
                  placeholder="Tulis Jobdesk & Tanggung Jawab..."
                  className="w-full px-3.5 py-2.5 rounded-xl liquid-glass-subtle text-xs"
                />
                <textarea
                  rows={2}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Kualifikasi Pelamar..."
                  className="w-full px-3.5 py-2.5 rounded-xl liquid-glass-subtle text-xs"
                />
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={showSalary}
                    onChange={(e) => setShowSalary(e.target.checked)}
                    className="accent-[#10B981]"
                  />
                  Tampilkan Range Gaji ke Pelamar (boleh tidak)
                </label>
                {showSalary && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={salaryMin}
                      onChange={(e) => setSalaryMin(e.target.value)}
                      placeholder="Gaji Min (Rp)"
                      className="px-3.5 py-2 rounded-xl liquid-glass-subtle text-xs"
                    />
                    <input
                      type="number"
                      value={salaryMax}
                      onChange={(e) => setSalaryMax(e.target.value)}
                      placeholder="Gaji Max (Rp)"
                      className="px-3.5 py-2 rounded-xl liquid-glass-subtle text-xs"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold cursor-pointer"
                >
                  Publikasikan Lowongan
                </button>
              </form>

              <div className="lg:col-span-3 space-y-3">
                {jobs.map((job) => {
                  const shareUrl = `/careers#apply-${job.slug}`;
                  return (
                    <div key={job.id} className="liquid-glass rounded-3xl p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                job.status === 'OPEN'
                                  ? 'bg-[#10B981]/15 text-[#10B981]'
                                  : 'bg-slate-500/15 text-slate-500'
                              }`}
                            >
                              {job.status}
                            </span>
                            <span className="text-[11px] font-bold text-[#0EA5E9]">{job.outlet_name}</span>
                          </div>
                          <h3 className="text-base font-extrabold mt-1 flex items-center gap-2">
                            <Briefcase className="w-4 h-4 text-[#0EA5E9]" />
                            {job.title}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {job.show_salary && job.salary_min && job.salary_max
                              ? `Rp ${job.salary_min.toLocaleString('id-ID')} – Rp ${job.salary_max.toLocaleString('id-ID')}`
                              : 'Gaji dirahasiakan (Kompetitif)'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(`${window.location.origin}${shareUrl}`);
                              setCopiedSlug(job.slug);
                              setTimeout(() => setCopiedSlug(null), 2000);
                            }}
                            className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedSlug === job.slug ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedSlug === job.slug ? 'Tersalin' : 'Copy Link'}
                          </button>
                          <button
                            onClick={() => toggleJobStatus(job.id)}
                            className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-[11px] font-bold cursor-pointer"
                          >
                            {job.status === 'OPEN' ? 'Tutup' : 'Buka'}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">{job.jobdesk}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal Preview & Cetak CV Pelamar untuk Manajer / HR */}
      {previewCv && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-popover rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
              <div>
                <p className="text-[11px] font-bold text-[#10B981]">
                  CURRICULUM VITAE • {previewCv.ap.tracking_code || previewCv.ap.id}
                </p>
                <h3 className="text-lg font-extrabold">{previewCv.ap.full_name}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printCvSheet(previewCv.ap, previewCv.aiScore, previewCv.aiInsight)}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak CV (Untuk Manajer)
                </button>
                <button
                  onClick={() => downloadApplicantCvPdf(previewCv.ap, previewCv.aiScore, previewCv.aiInsight)}
                  className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#0EA5E9]" />
                  Unduh PDF
                </button>
                <button
                  onClick={() => setPreviewCv(null)}
                  className="p-2 rounded-full liquid-glass-subtle cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="rounded-2xl p-4 bg-[#10B981]/10 border border-[#10B981]/30 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <p><strong>Posisi Dilamar:</strong> {previewCv.ap.position_applied}</p>
                <p><strong>AI Match Score:</strong> {previewCv.aiScore}/100</p>
                <p><strong>Email:</strong> {previewCv.ap.email}</p>
                <p><strong>No. HP/WA:</strong> {previewCv.ap.phone}</p>
                <p><strong>Usia / Pengalaman:</strong> {previewCv.ap.age ?? '-'} thn / {previewCv.ap.experience_years ?? 0} thn</p>
                <p><strong>Domisili:</strong> {previewCv.ap.cv_profile?.address || '-'} ({previewCv.ap.distance_km ?? '-'} km)</p>
              </div>

              <div className="space-y-1">
                <h4 className="font-extrabold text-[#0EA5E9]">Ringkasan Profil</h4>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {previewCv.ap.cv_profile?.summary || previewCv.ap.cover_letter || '-'}
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-extrabold text-[#0EA5E9]">Riwayat Pengalaman Kerja</h4>
                {(previewCv.ap.cv_profile?.work_history || []).map((w, idx) => (
                  <div key={idx} className="rounded-2xl p-3 liquid-glass-subtle space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <p className="font-bold">{w.role} — {w.company}</p>
                      <span className="text-[11px] text-slate-500 font-semibold">{w.period}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{w.highlights}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl p-3 liquid-glass-subtle space-y-1">
                  <h4 className="font-extrabold text-[#10B981]">Pendidikan Terakhir</h4>
                  <p>{previewCv.ap.cv_profile?.education || '-'}</p>
                </div>
                <div className="rounded-2xl p-3 liquid-glass-subtle space-y-1">
                  <h4 className="font-extrabold text-[#10B981]">Sertifikasi &amp; Keahlian</h4>
                  <p>{[...(previewCv.ap.cv_profile?.certifications || []), ...(previewCv.ap.skills || [])].join(' • ') || '-'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Update Tahap, Jadwal Interview/Test & Alasan Penolakan */}
      {stageModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-popover rounded-3xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-[#10B981]">UPDATE PIPELINE REKRUTMEN</p>
                <h3 className="text-lg font-extrabold">{stageModal.full_name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {stageModal.position_applied} • {stageModal.tracking_code || stageModal.id}
                </p>
              </div>
              <button
                onClick={() => setStageModal(null)}
                className="p-2 rounded-full liquid-glass-subtle cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={submitStageModal} className="space-y-3 text-xs">
              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 ml-1">
                  Pilih Tahap Tujuan
                </label>
                <select
                  value={modalStage}
                  onChange={(e) => setModalStage(e.target.value as ApplicantStage)}
                  className="mt-1 w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle font-bold"
                >
                  {STAGES.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              {(modalStage === 'INTERVIEW_HR' || modalStage === 'INTERVIEW_USER' || modalStage === 'TEST') && (
                <div className="rounded-2xl p-3.5 bg-[#10B981]/10 border border-[#10B981]/30 space-y-2.5">
                  <p className="font-extrabold text-[#10B981]">
                    Jadwal Wajib (Otomatis Masuk ke Reminder Hari Ini)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold">Tanggal</label>
                      <input
                        type="date"
                        value={modalDate}
                        onChange={(e) => setModalDate(e.target.value)}
                        className="mt-0.5 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold">Jam (WIB)</label>
                      <input
                        type="time"
                        value={modalTime}
                        onChange={(e) => setModalTime(e.target.value)}
                        className="mt-0.5 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-semibold"
                      />
                    </div>
                  </div>
                  <input
                    value={modalInterviewer}
                    onChange={(e) => setModalInterviewer(e.target.value)}
                    placeholder="PIC Interviewer / Lokasi (cth: Usna HR / Outlet SuperCup)"
                    className="w-full px-3 py-2 rounded-xl liquid-glass-subtle"
                  />
                </div>
              )}

              {modalStage === 'REJECTED' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-rose-500 ml-1">
                    Alasan Penolakan (Wajib Diisi untuk Arsip HR)
                  </label>
                  <input
                    value={modalRejectionReason}
                    onChange={(e) => setModalRejectionReason(e.target.value)}
                    placeholder="Cth: Jarak/shift belum sesuai atau pengalaman belum mencukupi"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-xs font-semibold focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 ml-1">
                  Catatan Evaluasi HR / Manajer (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="Ringkasan hasil screening, interview, atau test..."
                  className="mt-1 w-full px-3.5 py-2 rounded-2xl liquid-glass-subtle"
                />
              </div>

              {modalErr && (
                <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-rose-500 font-bold">{modalErr}</p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStageModal(null)}
                  className="px-4 py-2.5 rounded-2xl liquid-glass-subtle font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modalSaving}
                  className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {modalSaving ? 'Menyimpan...' : 'Simpan Tahap'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminRecruitmentPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Memuat modul Rekrutmen...</div>}>
      <RecruitmentContent />
    </Suspense>
  );
}
