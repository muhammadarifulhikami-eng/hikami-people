'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { Employee, JobApplicant, LeaveRequest, Outlet } from '@/types/hikami';
import { CalendarClock, Download, Plus, X } from 'lucide-react';

interface ScheduleBlock {
  id: string;
  hour: string;
  title: string;
  subtitle: string;
  duration: string;
  tone: 'emerald' | 'neutral' | 'amber' | 'violet' | 'sky' | 'indigo';
}

export default function AdminSchedulePage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [applicants, setApplicants] = useState<JobApplicant[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState('ALL');
  const [viewMode, setViewMode] = useState<'DAY' | 'WEEK' | 'MONTH'>('DAY');
  const [dateLabel, setDateLabel] = useState('8 Des 2026');
  const [modalOpen, setModalOpen] = useState(false);
  const [newHour, setNewHour] = useState('08:00');
  const [newTitle, setNewTitle] = useState('');
  const [newUnit, setNewUnit] = useState('Head Office');
  const [newDuration, setNewDuration] = useState('1 jam');
  const [customBlocks, setCustomBlocks] = useState<ScheduleBlock[]>([]);

  const loadData = useCallback(async () => {
    setDateLabel(
      new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    );
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    setOutlets((d.outlets || []).filter((o: Outlet) => o.is_active));
    setEmployees(d.employees || []);
    setLeaves(d.leaveRequests || []);
    setApplicants(d.applicants || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const baseBlocks: ScheduleBlock[] = [
    {
      id: 'b-1',
      hour: '08:00',
      title: 'Shift Pagi Central Kitchen (5 Kru)',
      subtitle: '08:00 – 10:00 WIB',
      duration: '2 jam',
      tone: 'emerald',
    },
    {
      id: 'b-2',
      hour: '08:00',
      title: 'Review Absensi & Log Zero-Trust',
      subtitle: '08:30 – 10:00 WIB',
      duration: '1 jam 30 mnt',
      tone: 'neutral',
    },
    {
      id: 'b-3',
      hour: '10:00',
      title: `Interview HR — ${applicants[0]?.full_name || 'Tasya Ramadhani'}`,
      subtitle: `10:30 – 11:30 WIB · ${applicants[0]?.position_applied || 'SuperCup'}`,
      duration: '1 jam',
      tone: 'amber',
    },
    {
      id: 'b-4',
      hour: '10:00',
      title: 'Sinkronisasi Payroll PPh 21 TER',
      subtitle: '10:30 – 12:00 WIB · Head Office',
      duration: '1 jam 30 mnt',
      tone: 'violet',
    },
    {
      id: 'b-5',
      hour: '14:00',
      title: `Interview User — ${applicants[1]?.full_name || 'Nadia Kusuma'} (Budi Santoso)`,
      subtitle: `14:00 – 15:00 WIB · ${applicants[1]?.position_applied || 'Outlet SuperCup'}`,
      duration: '1 jam',
      tone: 'sky',
    },
    {
      id: 'b-6',
      hour: '16:00',
      title: `Test Kandidat — ${applicants[2]?.full_name || 'Clara Wijaya'} (Growth Marketing)`,
      subtitle: '16:00 – 17:00 WIB · Tim Marketing HO',
      duration: '1 jam',
      tone: 'indigo',
    },
  ];

  const allBlocks = [...baseBlocks, ...customBlocks];
  const hours = ['08:00', '10:00', '14:00', '16:00'];

  const toneClasses: Record<ScheduleBlock['tone'], string> = {
    emerald: 'bg-emerald-container/85 text-on-emerald-container border-emerald-brand/30',
    neutral: 'bg-light-surface-container-low/90 text-light-on-surface border-light-outline-variant',
    amber: 'bg-amber-container/85 text-on-amber-container border-amber-warning/30',
    violet: 'bg-violet-container/85 text-on-violet-container border-violet-brand/30',
    sky: 'bg-sky-container/85 text-on-sky-container border-sky-info/30',
    indigo: 'bg-indigo-container/85 text-on-indigo-container border-cobalt-brand/30',
  };

  function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCustomBlocks((prev) => [
      ...prev,
      {
        id: `custom-${prev.length + 1}`,
        hour: newHour,
        title: newTitle.trim(),
        subtitle: `${newHour} WIB · ${newUnit}`,
        duration: newDuration,
        tone: 'indigo',
      },
    ]);
    setNewTitle('');
    setModalOpen(false);
  }

  function handleExportSchedule() {
    const csv = ['Waktu,Agenda,Detail,Durasi', ...allBlocks.map((b) => `"${b.hour}","${b.title}","${b.subtitle}","${b.duration}"`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jadwal-shift-inara-group.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const pendingLeaves = leaves.filter((l) => l.status !== 'APPROVED' && l.status !== 'REJECTED').length;

  return (
    <AdminShell
      unitCount={outlets.length || 14}
      staffCount={employees.filter((e) => e.role === 'EMPLOYEE').length || 71}
      pendingCount={pendingLeaves}
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-container text-cobalt-brand flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-light-on-surface tracking-tight">Jadwal &amp; Shift</h1>
            <p className="text-xs text-light-on-surface-variant">
              Atur jadwal shift fleksibel lintas {outlets.length || 14} unit, interview HR, dan agenda tim
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportSchedule}
            className="px-4 py-2 rounded-xl btn-stitch-glass text-xs font-semibold text-light-on-surface flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Jadwal
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-xl btn-stitch-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Jadwal
          </button>
        </div>
      </div>

      {/* Filter & View Switcher Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-bold text-light-on-surface">{dateLabel}</h2>
          <select
            value={selectedOutletId}
            onChange={(e) => setSelectedOutletId(e.target.value)}
            className="px-3.5 py-1.5 rounded-xl stitch-input text-xs font-semibold"
          >
            <option value="ALL">Semua Unit ({outlets.length || 14})</option>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.code} — {o.name}
              </option>
            ))}
          </select>
        </div>
        <div className="inline-flex items-center p-1 rounded-xl glass-card gap-1">
          {(['DAY', 'WEEK', 'MONTH'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                viewMode === m ? 'bg-cobalt-brand text-white shadow-sm' : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {m === 'DAY' ? 'Hari Ini' : m === 'WEEK' ? 'Minggu' : 'Bulan'}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline Schedule Card */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between text-xs pb-2 border-b border-light-outline-variant/60">
          <div className="flex items-center gap-12">
            <span className="font-semibold text-light-on-surface-variant">Waktu</span>
            <span className="font-semibold text-light-on-surface-variant">Agenda &amp; Shift Fleksibel</span>
          </div>
          <span className="font-semibold text-cobalt-brand">Sekarang • 09:35 WIB</span>
        </div>

        <div className="space-y-4">
          {hours.map((hr, idx) => {
            const slotBlocks = allBlocks.filter((b) => b.hour === hr);
            return (
              <React.Fragment key={hr}>
                <div className="flex items-start gap-6">
                  <span className="w-12 shrink-0 font-mono text-xs text-light-on-surface-variant pt-3">{hr}</span>
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {slotBlocks.map((b) => (
                      <div key={b.id} className={`rounded-xl p-3.5 border flex items-end justify-between gap-3 ${toneClasses[b.tone]}`}>
                        <div>
                          <p className="text-xs font-bold">{b.title}</p>
                          <p className="text-[11px] opacity-85 mt-0.5">{b.subtitle}</p>
                        </div>
                        <span className="text-[11px] font-semibold whitespace-nowrap">{b.duration}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {idx === 0 && (
                  <div className="flex items-center gap-4">
                    <span className="px-2 py-0.5 rounded-full bg-cobalt-brand text-white font-mono text-[10px] font-bold">
                      09:35
                    </span>
                    <div className="flex-1 h-0.5 bg-cobalt-brand/70 rounded-full" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Modal Tambah Jadwal Fleksibel */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleAddBlock}
            onClick={(e) => e.stopPropagation()}
            className="glass-popover rounded-2xl w-full max-w-md p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-light-on-surface">Tambah Jadwal Fleksibel</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold">Jam Slot</label>
              <select
                value={newHour}
                onChange={(e) => setNewHour(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
              >
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {h} WIB
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Judul Shift / Agenda</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Contoh: Shift Sore Outlet Sajiva (4 Kru)"
                className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold">Unit</label>
                <input
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Durasi</label>
                <input
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl stitch-input text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl btn-stitch-glass text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl btn-stitch-primary text-xs font-semibold cursor-pointer">
                Simpan Jadwal
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
