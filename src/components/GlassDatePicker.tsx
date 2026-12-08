'use client';

import React, { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

interface GlassDatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  label?: string;
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function GlassDatePicker({ value, onChange, label }: GlassDatePickerProps) {
  const [open, setOpen] = useState(false);
  const parsed = value ? new Date(value + 'T00:00:00') : new Date('2026-12-03T00:00:00');
  const [viewYear, setViewYear] = useState(parsed.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed.getMonth());

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function selectDay(day: number) {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const displayLabel = value
    ? `${parsed.getDate()} ${MONTHS_ID[parsed.getMonth()].slice(0, 3)} ${parsed.getFullYear()}`
    : 'Pilih Tanggal';

  return (
    <div className="relative">
      {label && <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">{label}</span>}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2.5 rounded-xl liquid-glass-subtle text-xs font-bold flex items-center justify-between gap-2 cursor-pointer hover:border-[#38BDF8]/60 transition"
      >
        <span>{displayLabel}</span>
        <CalendarIcon className="w-3.5 h-3.5 text-[#38BDF8]" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 glass-popover rounded-2xl p-3 min-w-[240px]">
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={prevMonth} className="p-1 rounded-lg liquid-glass-subtle cursor-pointer">
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-extrabold">
              {MONTHS_ID[viewMonth]} {viewYear}
            </span>
            <button type="button" onClick={nextMonth} className="p-1 rounded-lg liquid-glass-subtle cursor-pointer">
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
            {['M', 'S', 'S', 'R', 'K', 'J', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
            {cells.map((day, idx) => {
              if (!day) return <span key={idx} />;
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isSelected = iso === value;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => selectDay(day)}
                  className={`py-1 rounded-lg font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#38BDF8] text-[#0A1628] shadow-sm'
                      : 'hover:bg-white/35 dark:hover:bg-white/10'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
