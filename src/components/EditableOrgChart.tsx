'use client';

import React, { useEffect, useState } from 'react';
import { Employee } from '@/types/hikami';
import { Check, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';

interface LeaderNode {
  id: string;
  name: string;
  title: string;
  tone: 'amber' | 'indigo' | 'emerald';
}

interface OrgChartConfig {
  leaders: LeaderNode[];
  unitManagers: Record<string, string>;
}

const STORAGE_KEY = 'hikami_org_chart_inara_v1';

export function EditableOrgChart({
  employees,
  outlets,
  showToggle = false,
}: {
  employees: Employee[];
  outlets: { id: string; code: string; name: string }[];
  showToggle?: boolean;
}) {
  const [visible, setVisible] = useState(true);
  const [editing, setEditing] = useState(false);
  const [config, setConfig] = useState<OrgChartConfig | null>(null);

  const buildDefaultConfig = React.useCallback((): OrgChartConfig => {
    const hrAdmins = employees.filter((e) => e.role === 'HR_ADMIN');
    const leaders: LeaderNode[] = [
      { id: 'lead-dir', name: 'Direktur Inara Group', title: 'PIMPINAN / OWNER INARA', tone: 'amber' },
      ...hrAdmins.map((hr, idx) => ({
        id: `lead-hr-${idx}`,
        name: hr.full_name,
        title: 'HR ADMIN',
        tone: 'indigo' as const,
      })),
    ];
    if (hrAdmins.length === 0) {
      leaders.push({ id: 'lead-hr-default', name: 'Usna', title: 'HR ADMIN', tone: 'indigo' });
    }
    const unitManagers: Record<string, string> = {};
    for (const o of outlets) {
      const mgr = employees.find((e) => e.outlet_id === o.id && e.role === 'OUTLET_MANAGER');
      if (mgr) unitManagers[o.id] = mgr.full_name;
    }
    return { leaders, unitManagers };
  }, [employees, outlets]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OrgChartConfig;
        if (parsed && Array.isArray(parsed.leaders)) {
          setConfig({
            leaders: parsed.leaders,
            unitManagers: parsed.unitManagers || {},
          });
          return;
        }
      }
    } catch {
      // ignore invalid storage
    }
    setConfig(buildDefaultConfig());
  }, [buildDefaultConfig]);

  const activeConfig = config || buildDefaultConfig();

  function saveConfig(next: OrgChartConfig) {
    setConfig(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }

  function updateLeader(id: string, patch: Partial<LeaderNode>) {
    saveConfig({
      ...activeConfig,
      leaders: activeConfig.leaders.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    });
  }

  function addLeader() {
    const nextIdx = activeConfig.leaders.length + 1;
    saveConfig({
      ...activeConfig,
      leaders: [
        ...activeConfig.leaders,
        { id: `lead-custom-${nextIdx}`, name: 'Nama Pimpinan', title: 'JABATAN', tone: 'emerald' },
      ],
    });
  }

  function removeLeader(id: string) {
    saveConfig({
      ...activeConfig,
      leaders: activeConfig.leaders.filter((l) => l.id !== id),
    });
  }

  function updateUnitManager(outletId: string, mgrName: string) {
    saveConfig({
      ...activeConfig,
      unitManagers: {
        ...activeConfig.unitManagers,
        [outletId]: mgrName,
      },
    });
  }

  function resetDefault() {
    const def = buildDefaultConfig();
    saveConfig(def);
  }

  const toneClasses: Record<LeaderNode['tone'], string> = {
    amber: 'bg-amber-container/75 border-amber-warning/40 text-light-on-surface',
    indigo: 'bg-indigo-container/85 border-cobalt-brand/35 text-light-on-surface',
    emerald: 'bg-emerald-container/75 border-emerald-brand/35 text-light-on-surface',
  };

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-light-on-surface">Struktur Organisasi Inara Group</h2>
          <p className="text-[11px] text-light-on-surface-variant">
            Pimpinan Inara Group → HR Admin → Outlet Manager → Kru per Unit (jalur approval &amp; handover).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {visible && (
            <>
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={addLeader}
                    className="px-3 py-1.5 rounded-xl btn-stitch-glass text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-cobalt-brand" /> Tambah Pimpinan
                  </button>
                  <button
                    type="button"
                    onClick={resetDefault}
                    className="px-3 py-1.5 rounded-xl btn-stitch-glass text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Default
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-3.5 py-1.5 rounded-xl btn-stitch-primary text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Simpan &amp; Selesai
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="px-3.5 py-1.5 rounded-xl btn-stitch-glass text-[11px] font-semibold text-cobalt-brand flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit Bagan
                </button>
              )}
            </>
          )}
          {showToggle && (
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-container text-on-emerald-container text-[11px] font-bold cursor-pointer"
            >
              {visible ? 'Sembunyikan Bagan' : 'Tampilkan Bagan'}
            </button>
          )}
        </div>
      </div>

      {visible && (
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[640px] space-y-4">
            {/* Leadership Nodes */}
            <div className="flex flex-wrap justify-center gap-3">
              {activeConfig.leaders.map((node) => (
                <div
                  key={node.id}
                  className={`rounded-2xl px-4 py-2.5 text-center text-xs border min-w-[165px] ${toneClasses[node.tone]}`}
                >
                  {editing ? (
                    <div className="space-y-1.5">
                      <input
                        value={node.name}
                        onChange={(e) => updateLeader(node.id, { name: e.target.value })}
                        placeholder="Nama"
                        className="w-full px-2 py-1 rounded-lg stitch-input text-xs font-bold text-center"
                      />
                      <input
                        value={node.title}
                        onChange={(e) => updateLeader(node.id, { title: e.target.value })}
                        placeholder="Jabatan"
                        className="w-full px-2 py-0.5 rounded-lg stitch-input text-[10px] font-semibold text-center uppercase"
                      />
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        <select
                          value={node.tone}
                          onChange={(e) => updateLeader(node.id, { tone: e.target.value as LeaderNode['tone'] })}
                          className="px-1.5 py-0.5 rounded stitch-input text-[10px]"
                        >
                          <option value="amber">Amber</option>
                          <option value="indigo">Indigo</option>
                          <option value="emerald">Emerald</option>
                        </select>
                        {activeConfig.leaders.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeLeader(node.id)}
                            title="Hapus"
                            className="p-1 rounded text-light-error hover:bg-light-error-container cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="font-bold text-light-on-surface">{node.name}</p>
                      <p className="text-[10px] font-semibold text-light-on-surface-variant uppercase tracking-wide mt-0.5">
                        {node.title}
                      </p>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="mx-auto h-4 w-px bg-light-outline-variant" />

            {/* Unit Cards */}
            <div className="grid grid-flow-col auto-cols-[215px] gap-3 justify-start">
              {outlets.map((o) => {
                const defaultMgr = employees.find((e) => e.outlet_id === o.id && e.role === 'OUTLET_MANAGER');
                const mgrName =
                  activeConfig.unitManagers[o.id] !== undefined
                    ? activeConfig.unitManagers[o.id]
                    : defaultMgr?.full_name || '';
                const crew = employees.filter((e) => e.outlet_id === o.id && e.role === 'EMPLOYEE');
                const isHo = o.code.endsWith('-HO');
                return (
                  <div
                    key={o.id}
                    className={`rounded-2xl p-3.5 space-y-2 border text-xs ${
                      isHo ? 'bg-indigo-container/60 border-cobalt-brand/25' : 'bg-emerald-container/50 border-emerald-brand/25'
                    }`}
                  >
                    <p className="font-mono font-bold text-light-on-surface truncate">{o.code}</p>
                    <p className="text-[11px] text-light-on-surface-variant truncate">{o.name}</p>
                    {editing ? (
                      <div>
                        <label className="text-[10px] font-semibold text-light-on-surface-variant">Manager Unit:</label>
                        <input
                          value={mgrName}
                          onChange={(e) => updateUnitManager(o.id, e.target.value)}
                          placeholder="Nama Manager..."
                          list={`mgr-opts-${o.id}`}
                          className="mt-0.5 w-full px-2 py-1 rounded-lg stitch-input text-[11px] font-semibold"
                        />
                        <datalist id={`mgr-opts-${o.id}`}>
                          {employees
                            .filter((e) => e.role !== 'PLATFORM_OWNER')
                            .map((e) => (
                              <option key={e.id} value={e.full_name} />
                            ))}
                        </datalist>
                      </div>
                    ) : (
                      <p className="text-[11px] text-light-on-surface">
                        Manager: <strong>{mgrName || '—'}</strong>
                      </p>
                    )}
                    <p className="text-[11px] font-bold text-cobalt-brand tabular-nums">{crew.length} Kru</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
