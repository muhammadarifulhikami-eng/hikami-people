import { NextRequest, NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';
import { Outlet } from '@/types/hikami';

function generateJoinCode(code: string): string {
  const prefix = code.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6) || 'UNIT';
  const rand = Math.floor(1000 + Math.random() * 8999);
  return `${prefix}-${rand}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDemoDb();
    const {
      companyId = 'comp-inara-001',
      code,
      name,
      category = 'Outlet F&B',
      address = '',
      latitude,
      longitude,
      allowedRadiusMeters = 50,
      timezone = 'Asia/Jakarta',
      wifiBssids = [],
    } = body;

    if (!code || !name) {
      return NextResponse.json({ error: 'Kode Unit dan Nama Unit wajib diisi.' }, { status: 400 });
    }

    const newOutletId = `out-${Date.now()}`;
    const newOutlet: Outlet = {
      id: newOutletId,
      company_id: companyId,
      code: String(code).toUpperCase(),
      name,
      category,
      address,
      latitude: Number(latitude) || -6.2088,
      longitude: Number(longitude) || 106.8456,
      allowed_radius_meters: Number(allowedRadiusMeters) || 50,
      timezone,
      join_code: generateJoinCode(code),
      join_code_active: true,
      is_active: true,
      deleted_at: null,
      wifi_bssids: (wifiBssids as Array<{ ssid_name: string; bssid_mac: string; notes?: string }>).map((w, idx) => ({
        id: `wifi-${Date.now()}-${idx}`,
        outlet_id: newOutletId,
        ssid_name: w.ssid_name,
        bssid_mac: w.bssid_mac.toUpperCase(),
        notes: w.notes || '',
        is_active: true,
      })),
    };

    db.outlets.push(newOutlet);
    db.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      company_id: companyId,
      actor_name: 'HR Super Admin',
      event_type: 'OUTLET_CREATED',
      severity: 'INFO',
      description: `Unit baru "${newOutlet.name}" (${newOutlet.code}) ditambahkan dengan Join Code ${newOutlet.join_code}.`,
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, outlet: newOutlet });
  } catch {
    return NextResponse.json({ error: 'Gagal menambahkan unit/outlet.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDemoDb();
    const { action, outletId } = body;

    const outlet = db.outlets.find((o) => o.id === outletId);
    if (!outlet) return NextResponse.json({ error: 'Outlet tidak ditemukan.' }, { status: 404 });

    if (action === 'REGENERATE_JOIN_CODE') {
      outlet.join_code = generateJoinCode(outlet.code);
      return NextResponse.json({ success: true, outlet });
    }

    if (action === 'TOGGLE_JOIN_CODE') {
      outlet.join_code_active = !outlet.join_code_active;
      return NextResponse.json({ success: true, outlet });
    }

    if (action === 'UPDATE_GEOFENCE') {
      outlet.latitude = Number(body.latitude ?? outlet.latitude);
      outlet.longitude = Number(body.longitude ?? outlet.longitude);
      outlet.allowed_radius_meters = Number(body.allowedRadiusMeters ?? outlet.allowed_radius_meters);
      return NextResponse.json({ success: true, outlet });
    }

    if (action === 'ADD_WIFI') {
      const { ssid_name, bssid_mac, notes } = body;
      outlet.wifi_bssids.push({
        id: `wifi-${Date.now()}`,
        outlet_id: outlet.id,
        ssid_name,
        bssid_mac: String(bssid_mac).toUpperCase(),
        notes,
        is_active: true,
      });
      return NextResponse.json({ success: true, outlet });
    }

    if (action === 'SOFT_DELETE') {
      const { targetOutletId, confirmCode, reason, adminPin } = body;
      if (confirmCode !== outlet.code) {
        return NextResponse.json({ error: 'Konfirmasi Kode Unit tidak cocok.' }, { status: 400 });
      }
      if (!adminPin || String(adminPin).length < 4) {
        return NextResponse.json({ error: 'PIN Super Admin minimal 4 digit.' }, { status: 400 });
      }

      const activeStaff = db.employees.filter((e) => e.outlet_id === outlet.id && e.is_active);
      if (activeStaff.length > 0 && !targetOutletId) {
        return NextResponse.json(
          { error: `Terdapat ${activeStaff.length} staf aktif. Wajib pilih cabang tujuan migrasi.` },
          { status: 400 }
        );
      }

      if (targetOutletId) {
        activeStaff.forEach((emp) => {
          emp.outlet_id = targetOutletId;
        });
      }

      outlet.is_active = false;
      outlet.join_code_active = false;
      outlet.deleted_at = new Date().toISOString();
      outlet.deletion_reason = reason || 'Diarsipkan oleh Super Admin';

      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        company_id: outlet.company_id,
        actor_name: 'HR Super Admin',
        event_type: 'OUTLET_SOFT_DELETED',
        severity: 'CRITICAL',
        description: `Unit ${outlet.name} (${outlet.code}) diarsipkan. ${activeStaff.length} staf dimigrasikan. Alasan: ${outlet.deletion_reason}`,
        created_at: new Date().toISOString(),
      });

      return NextResponse.json({ success: true, outlet, migratedCount: activeStaff.length });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Gagal memperbarui outlet.' }, { status: 500 });
  }
}
