'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PortalNavbar } from '@/components/PortalNavbar';
import { AdminSidebar } from '@/components/AdminSidebar';
import { Employee, Outlet, TimezoneId } from '@/types/hikami';
import {
  Building2,
  Copy,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
  Wifi,
  X,
} from 'lucide-react';

const CATEGORIES: Outlet['category'][] = [
  'Head Office',
  'Outlet F&B',
  'Produksi',
  'Kitchen',
  'Gudang',
  'Frozen',
  'Pastry',
];

export default function DynamicOutletsPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [outletSearch, setOutletSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Create form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Outlet['category']>('Outlet F&B');
  const [timezone, setTimezone] = useState<TimezoneId>('Asia/Jakarta');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(-6.2088);
  const [longitude, setLongitude] = useState(106.8456);
  const [radius, setRadius] = useState(50);
  const [pinMode, setPinMode] = useState(true);
  const [mapZoom, setMapZoom] = useState(17);
  const [mapQuery, setMapQuery] = useState('');
  const [activeMapSearch, setActiveMapSearch] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState<Array<{ label: string; sub: string; lat: number; lon: number }>>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [cloneSourceId, setCloneSourceId] = useState('');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiBssid, setWifiBssid] = useState('');

  // Soft Delete 4-Stage Modal
  const [deleteTarget, setDeleteTarget] = useState<Outlet | null>(null);
  const [migrateOutletId, setMigrateOutletId] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [deleteReason, setDeleteReason] = useState('Relokasi / Penutupan Cabang');
  const [adminPin, setAdminPin] = useState('');

  const loadData = useCallback(async () => {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const d = await res.json();
    setOutlets(d.outlets || []);
    setEmployees(d.employees || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Live Place Autocomplete (seperti Google Maps dropdown)
  useEffect(() => {
    const q = mapQuery.trim();
    if (q.length < 3 || /(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/.test(q)) {
      setPlaceSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingPlaces(true);
      try {
        const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&lat=-6.2088&lon=106.8456`);
        const data = await res.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        const mapped = features.map(
          (f: { geometry?: { coordinates?: [number, number] }; properties?: { name?: string; street?: string; city?: string; state?: string } }) => ({
            label: f.properties?.name || f.properties?.street || q,
            sub: [f.properties?.street, f.properties?.city, f.properties?.state].filter(Boolean).join(', '),
            lon: Number((f.geometry?.coordinates?.[0] ?? 106.8456).toFixed(6)),
            lat: Number((f.geometry?.coordinates?.[1] ?? -6.2088).toFixed(6)),
          })
        );
        setPlaceSuggestions(mapped);
      } catch {
        setPlaceSuggestions([]);
      } finally {
        setSearchingPlaces(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [mapQuery]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  function handleCloneFromUnit(sourceId: string) {
    setCloneSourceId(sourceId);
    const src = outlets.find((o) => o.id === sourceId);
    if (!src) return;
    setLatitude(src.latitude);
    setLongitude(src.longitude);
    setRadius(src.allowed_radius_meters);
    setAddress(src.address);
    if (src.wifi_bssids[0]) {
      setWifiSsid(src.wifi_bssids[0].ssid_name);
      setWifiBssid(src.wifi_bssids[0].bssid_mac);
    }
    notify(`Lokasi & Wi-Fi BSSID disalin dari ${src.name}.`);
  }

  async function handleCreateOutlet(e: React.FormEvent) {
    e.preventDefault();
    const wifiList =
      wifiSsid && wifiBssid ? [{ ssid_name: wifiSsid, bssid_mac: wifiBssid, notes: 'Router Utama' }] : [];
    const res = await fetch('/api/outlets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        name,
        category,
        timezone,
        address,
        latitude,
        longitude,
        allowedRadiusMeters: radius,
        wifiBssids: wifiList,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      notify(d.error);
      return;
    }
    setCode('');
    setName('');
    setAddress('');
    setWifiSsid('');
    setWifiBssid('');
    await loadData();
    notify(`Unit ${d.outlet.name} berhasil dibuat dengan Join Code ${d.outlet.join_code}.`);
  }

  async function regenerateJoinCode(outletId: string) {
    await fetch('/api/outlets', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'REGENERATE_JOIN_CODE', outletId }),
    });
    await loadData();
    notify('Outlet Join Code diacak ulang.');
  }

  async function toggleJoinCode(outletId: string) {
    await fetch('/api/outlets', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_JOIN_CODE', outletId }),
    });
    await loadData();
  }

  async function executeSoftDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget) return;
    const res = await fetch('/api/outlets', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'SOFT_DELETE',
        outletId: deleteTarget.id,
        targetOutletId: migrateOutletId,
        confirmCode,
        reason: deleteReason,
        adminPin,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      notify(d.error);
      return;
    }
    setDeleteTarget(null);
    setConfirmCode('');
    setAdminPin('');
    await loadData();
    notify(`Cabang diarsipkan (${d.migratedCount} staf dimigrasikan) & dicatat ke Security Audit Logs.`);
  }

  const activeOutlets = outlets.filter((o) => o.is_active);
  const filteredActiveOutlets = activeOutlets.filter(
    (o) =>
      !outletSearch.trim() ||
      o.name.toLowerCase().includes(outletSearch.toLowerCase()) ||
      o.code.toLowerCase().includes(outletSearch.toLowerCase()) ||
      o.category.toLowerCase().includes(outletSearch.toLowerCase())
  );
  const archivedOutlets = outlets.filter((o) => !o.is_active);

  return (
    <div className="min-h-screen flex flex-col">
      <PortalNavbar hideDesktopNav subtitle="Portal 4: Super Admin & Manajemen Outlet Dinamis" />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-5 flex flex-col lg:flex-row gap-5">
        <AdminSidebar unitCount={activeOutlets.length} staffCount={employees.filter((e) => e.role === 'EMPLOYEE').length} />
        <main className="flex-1 min-w-0 space-y-6">
        {toast && (
          <div className="rounded-2xl p-3 bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] text-xs font-bold">
            {toast}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Form Tambah Unit Dinamis */}
          <form onSubmit={handleCreateOutlet} className="liquid-glass rounded-3xl p-5 space-y-3">
            <h1 className="text-base font-extrabold flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#38BDF8]" />
              Tambah Unit / Outlet Baru
            </h1>

            <div className="liquid-glass-subtle rounded-2xl p-3 space-y-1.5">
              <label className="text-[11px] font-bold text-[#38BDF8]">
                Salin Lokasi &amp; Wi-Fi dari Unit Lain
              </label>
              <select
                value={cloneSourceId}
                onChange={(e) => handleCloneFromUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl liquid-glass text-xs font-semibold"
              >
                <option value="">-- Pilih unit untuk clone lokasi --</option>
                {activeOutlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
                placeholder="Kode (mis. PST-01)"
                className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-mono font-bold"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Outlet['category'])}
                className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-semibold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Nama Unit / Cabang"
              className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-semibold"
            />

            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value as TimezoneId)}
              className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-semibold"
            >
              <option value="Asia/Jakarta">WIB — Asia/Jakarta</option>
              <option value="Asia/Makassar">WITA — Asia/Makassar</option>
              <option value="Asia/Jayapura">WIT — Asia/Jayapura</option>
            </select>

            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Alamat lengkap..."
              className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
            />

            {/* Interactive Google Maps Pinpoint + Geofence Radius Slider */}
            <div className="liquid-glass-subtle rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1 text-[#10B981]">
                  <MapPin className="w-3.5 h-3.5" />
                  Google Maps Pinpoint
                </span>
                <button
                  type="button"
                  onClick={() => setPinMode((v) => !v)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                    pinMode ? 'bg-[#0EA5E9] text-white' : 'liquid-glass'
                  }`}
                >
                  {pinMode ? 'Mode Pinpoint: AKTIF' : 'Mode Geser Peta'}
                </button>
              </div>

              {/* Cari Tempat / Alamat dengan Dropdown Saran Lokasi + Zoom & Geser Peta */}
              <div className="relative">
                <div className="flex gap-1.5">
                  <input
                    value={mapQuery}
                    onChange={(e) => setMapQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const coordMatch = mapQuery.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
                        if (coordMatch) {
                          setLatitude(Number(coordMatch[1]));
                          setLongitude(Number(coordMatch[2]));
                          setActiveMapSearch('');
                          setPlaceSuggestions([]);
                          notify('Koordinat diperbarui ke titik Google Maps.');
                        } else if (mapQuery.trim()) {
                          setActiveMapSearch(mapQuery.trim());
                          setPinMode(false);
                          setPlaceSuggestions([]);
                          notify(`Menampilkan "${mapQuery.trim()}" di Google Maps.`);
                        }
                      }
                    }}
                    placeholder="Ketik nama jalan / tempat (min 3 huruf)..."
                    className="flex-1 px-2.5 py-1.5 rounded-xl liquid-glass text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const coordMatch = mapQuery.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
                      if (coordMatch) {
                        setLatitude(Number(coordMatch[1]));
                        setLongitude(Number(coordMatch[2]));
                        setActiveMapSearch('');
                        setPlaceSuggestions([]);
                        notify('Koordinat diperbarui ke titik Google Maps.');
                        return;
                      }
                      if (!mapQuery.trim()) return;
                      setActiveMapSearch(mapQuery.trim());
                      setPinMode(false);
                      setPlaceSuggestions([]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#0EA5E9] text-white text-[11px] font-bold cursor-pointer"
                  >
                    {searchingPlaces ? '...' : 'Cari'}
                  </button>
                </div>

                {placeSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1 z-50 rounded-2xl p-1.5 space-y-1 glass-popover max-h-48 overflow-y-auto">
                    {placeSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setLatitude(s.lat);
                          setLongitude(s.lon);
                          setAddress(s.sub ? `${s.label}, ${s.sub}` : s.label);
                          setMapQuery(s.label);
                          setActiveMapSearch('');
                          setPlaceSuggestions([]);
                          setPinMode(false);
                          notify(`Lokasi dipilih: ${s.label} (Anda bisa geser/zoom peta).`);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-[#38BDF8]/20 transition cursor-pointer flex items-start gap-2"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold truncate">{s.label}</p>
                          <p className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                            {s.sub || `${s.lat}, ${s.lon}`}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative rounded-xl overflow-hidden border border-[#38BDF8]/30 bg-slate-100 dark:bg-[#0A1628]">
                <iframe
                  title="Google Maps Pinpoint"
                  className="w-full h-48 border-0"
                  src={
                    activeMapSearch
                      ? `https://maps.google.com/maps?q=${encodeURIComponent(activeMapSearch)}&z=${mapZoom}&output=embed`
                      : `https://maps.google.com/maps?q=${latitude},${longitude}&z=${mapZoom}&output=embed`
                  }
                />
                {/* Zoom In / Zoom Out Controls */}
                <div className="absolute right-2 top-2 z-20 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.min(20, z + 1))}
                    title="Zoom In"
                    className="w-7 h-7 rounded-lg glass-popover text-sm font-black flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.max(12, z - 1))}
                    title="Zoom Out"
                    className="w-7 h-7 rounded-lg glass-popover text-sm font-black flex items-center justify-center cursor-pointer"
                  >
                    −
                  </button>
                </div>
                {pinMode && (
                  <div
                    onClick={(e) => {
                      setActiveMapSearch('');
                      const rect = e.currentTarget.getBoundingClientRect();
                      const dx = (e.clientX - rect.left) / rect.width - 0.5;
                      const dy = (e.clientY - rect.top) / rect.height - 0.5;
                      const scale = Math.pow(2, 17 - mapZoom);
                      setLatitude(Number((latitude - dy * 0.0022 * scale).toFixed(6)));
                      setLongitude(Number((longitude + dx * 0.0032 * scale).toFixed(6)));
                    }}
                    title="Klik titik mana saja di peta untuk memindahkan pin"
                    className="absolute inset-0 cursor-crosshair flex items-center justify-center bg-transparent"
                  >
                    <div
                      className="rounded-full bg-[#0EA5E9]/20 border-2 border-[#0EA5E9] flex items-center justify-center pointer-events-none"
                      style={{ width: `${Math.max(30, Math.min(110, radius / 1.5))}px`, height: `${Math.max(30, Math.min(110, radius / 1.5))}px` }}
                    >
                      <MapPin className="w-5 h-5 text-rose-500 drop-shadow" />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <input
                  type="number"
                  step="0.000001"
                  value={latitude}
                  onChange={(e) => {
                    setActiveMapSearch('');
                    setLatitude(Number(e.target.value));
                  }}
                  className="px-2.5 py-1.5 rounded-xl liquid-glass font-mono"
                  placeholder="Latitude"
                />
                <input
                  type="number"
                  step="0.000001"
                  value={longitude}
                  onChange={(e) => {
                    setActiveMapSearch('');
                    setLongitude(Number(e.target.value));
                  }}
                  className="px-2.5 py-1.5 rounded-xl liquid-glass font-mono"
                  placeholder="Longitude"
                />
              </div>

              {/* Hikami Attend Styled Geofencing Radius Control */}
              <div className="liquid-glass rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold flex items-center gap-1.5">
                    Radius Geofencing
                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-white font-extrabold text-[10px]">
                      {radius} m
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMapSearch('');
                      navigator.geolocation?.getCurrentPosition((pos) => {
                        setLatitude(Number(pos.coords.latitude.toFixed(6)));
                        setLongitude(Number(pos.coords.longitude.toFixed(6)));
                        notify('Koordinat GPS perangkat saat ini berhasil diambil.');
                      });
                    }}
                    className="text-[#0EA5E9] font-bold cursor-pointer"
                  >
                    Ambil GPS Saat Ini
                  </button>
                </div>

                <input
                  type="range"
                  min={15}
                  max={200}
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #38BDF8 0%, #10B981 ${Math.round(
                      ((radius - 15) / (200 - 15)) * 100
                    )}%, rgba(148,163,184,0.28) ${Math.round(((radius - 15) / (200 - 15)) * 100)}%)`,
                  }}
                  className="w-full hikami-range"
                />

                <div className="flex items-center justify-between gap-1">
                  {[25, 50, 100, 150, 200].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRadius(preset)}
                      className={`flex-1 py-1 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                        radius === preset
                          ? 'bg-[#0EA5E9] text-white shadow-sm'
                          : 'liquid-glass-subtle hover:border-[#38BDF8]'
                      }`}
                    >
                      {preset}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
                placeholder="Wi-Fi SSID"
                className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
              />
              <input
                value={wifiBssid}
                onChange={(e) => setWifiBssid(e.target.value)}
                placeholder="BSSID MAC (AA:BB:...)"
                className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-mono"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-[#0A1628] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Simpan Unit &amp; Terbitkan Join Code
            </button>
          </form>

          {/* Daftar Unit Aktif */}
          <div className="lg:col-span-2 space-y-4">
            <div className="liquid-glass rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold">
                Unit Aktif ({filteredActiveOutlets.length} dari {activeOutlets.length})
              </span>
              <input
                value={outletSearch}
                onChange={(e) => setOutletSearch(e.target.value)}
                placeholder="Cari kode / nama / kategori unit..."
                className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-xs w-full sm:w-64 focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredActiveOutlets.map((o) => {
                const staffCount = employees.filter((e) => e.outlet_id === o.id && e.is_active).length;
                return (
                  <div key={o.id} className="liquid-glass rounded-3xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                          {o.category} • {o.timezone}
                        </span>
                        <h3 className="text-sm font-extrabold mt-1">
                          {o.name} ({o.code})
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">{o.address}</p>
                      </div>
                      <button
                        onClick={() => {
                          setDeleteTarget(o);
                          const other = activeOutlets.find((x) => x.id !== o.id);
                          setMigrateOutletId(other?.id || '');
                        }}
                        className="p-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                        title="Arsipkan / Soft Delete Cabang"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Join Code Generator Box */}
                    <div className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-slate-600 dark:text-slate-400">Outlet Join Code ({staffCount} Staf)</p>
                        <p className="text-sm font-mono font-black text-[#10B981]">{o.join_code}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(o.join_code);
                            notify(`Join Code ${o.join_code} disalin.`);
                          }}
                          className="p-1.5 rounded-lg liquid-glass cursor-pointer"
                          title="Salin"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => regenerateJoinCode(o.id)}
                          className="p-1.5 rounded-lg liquid-glass cursor-pointer"
                          title="Acak Ulang"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#38BDF8]" />
                        </button>
                        <button
                          onClick={() => toggleJoinCode(o.id)}
                          className="p-1.5 rounded-lg liquid-glass cursor-pointer"
                          title={o.join_code_active ? 'Kunci Join Code' : 'Aktifkan Join Code'}
                        >
                          {o.join_code_active ? (
                            <Unlock className="w-3.5 h-3.5 text-[#10B981]" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-rose-400" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Geofence & Wi-Fi BSSID */}
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                      <p>
                        Radius Geofencing: <strong className="text-white">{o.allowed_radius_meters}m</strong> (
                        {o.latitude.toFixed(4)}, {o.longitude.toFixed(4)})
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {o.wifi_bssids.map((w) => (
                          <span
                            key={w.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full liquid-glass-subtle text-[10px] font-mono"
                          >
                            <Wifi className="w-3 h-3 text-[#38BDF8]" />
                            {w.ssid_name} ({w.bssid_mac})
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {archivedOutlets.length > 0 && (
              <div className="liquid-glass rounded-3xl p-4 space-y-2">
                <h3 className="text-xs font-bold text-slate-600 dark:text-slate-400">Cabang Diarsipkan (Soft Deleted)</h3>
                {archivedOutlets.map((a) => (
                  <div key={a.id} className="text-xs text-slate-500 flex justify-between">
                    <span>
                      {a.name} ({a.code}) — {a.deletion_reason}
                    </span>
                    <span>{a.deleted_at ? new Date(a.deleted_at).toLocaleDateString('id-ID') : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      </div>

      {/* 4-Stage Soft Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={executeSoftDelete} className="w-full max-w-md liquid-glass rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-rose-400">Arsipkan Cabang (Soft Delete 4 Tahap)</h3>
              <button type="button" onClick={() => setDeleteTarget(null)} className="p-1.5 rounded-full liquid-glass-subtle">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Unit: <strong>{deleteTarget.name}</strong> ({deleteTarget.code})
            </p>
            <div>
              <label className="text-[11px] text-slate-600 dark:text-slate-400">1. Migrasi Staf Aktif ke Cabang Tujuan</label>
              <select
                value={migrateOutletId}
                onChange={(e) => setMigrateOutletId(e.target.value)}
                required
                className="mt-1 w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
              >
                {activeOutlets
                  .filter((o) => o.id !== deleteTarget.id)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.code})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-600 dark:text-slate-400">
                2. Ketik ulang persis Kode Unit: <code>{deleteTarget.code}</code>
              </label>
              <input
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                required
                placeholder={deleteTarget.code}
                className="mt-1 w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-600 dark:text-slate-400">3. Alasan &amp; PIN Super Admin</label>
              <input
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                required
                className="mt-1 w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs mb-2"
              />
              <input
                type="password"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                required
                placeholder="PIN Super Admin (min 4 digit)"
                className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-rose-500 text-white font-bold text-xs cursor-pointer"
            >
              4. Arsipkan Cabang &amp; Catat ke Audit Log
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
