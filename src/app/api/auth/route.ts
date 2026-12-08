import { NextRequest, NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';
import { createSessionToken, SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/session';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  return NextResponse.json({ user: session });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;
    const db = getDemoDb();

    if (action === 'LOGOUT') {
      const res = NextResponse.json({ success: true });
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    }

    if (action === 'LOGIN_NIK') {
      const { employeeCode, pin, deviceId } = body;
      const emp = db.employees.find(
        (e) => e.employee_code.toUpperCase() === String(employeeCode).trim().toUpperCase()
      );
      if (!emp) {
        return NextResponse.json({ error: 'User ID / NIK tidak ditemukan.' }, { status: 404 });
      }
      if (emp.account_status === 'PENDING') {
        return NextResponse.json(
          { error: 'Akun Anda masih menunggu persetujuan (ACC) dari HR Admin.' },
          { status: 403 }
        );
      }

      const expectedPin = emp.pin_hash || '123456';
      if (String(pin || '') !== expectedPin) {
        return NextResponse.json({ error: 'Password / PIN salah.' }, { status: 401 });
      }

      if (!emp.bound_device_id && deviceId) {
        emp.bound_device_id = deviceId;
      }

      const token = await createSessionToken({
        id: emp.id,
        employee_code: emp.employee_code,
        full_name: emp.full_name,
        role: emp.role,
        company_id: emp.company_id,
        outlet_id: emp.outlet_id,
      });

      const res = NextResponse.json({ success: true, employee: emp });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 7 * 24 * 60 * 60,
      });
      return res;
    }

    if (action === 'SIGNUP_WITH_JOIN_CODE') {
      const { joinCode, fullName, employeeCode, email, phone, pin, role = 'EMPLOYEE', pdpAccepted, deviceId } = body;
      if (!pdpAccepted) {
        return NextResponse.json(
          { error: 'Wajib menyetujui Persetujuan UU PDP (UU No. 27 Tahun 2022).' },
          { status: 400 }
        );
      }
      const outlet = db.outlets.find(
        (o) => o.join_code.toUpperCase() === String(joinCode).trim().toUpperCase() && o.is_active && o.join_code_active
      );
      if (!outlet) {
        return NextResponse.json({ error: 'Outlet Join Code tidak valid atau sedang dikunci.' }, { status: 404 });
      }

      const newEmp = {
        id: `emp-${Date.now()}`,
        company_id: outlet.company_id,
        outlet_id: outlet.id,
        employee_code: String(employeeCode || `EMP-${Math.floor(200 + Math.random() * 799)}`).toUpperCase(),
        full_name: fullName,
        email: email || '',
        phone: phone || '',
        role: role === 'OUTLET_MANAGER' ? ('OUTLET_MANAGER' as const) : ('EMPLOYEE' as const),
        position_title: role === 'OUTLET_MANAGER' ? 'Outlet Manager' : 'Staff Operasional',
        account_status: 'PENDING' as const,
        bound_device_id: deviceId || null,
        pdp_consent_accepted: true,
        face_enrolled: true,
        annual_leave_quota: 12,
        annual_leave_used: 0,
        pin_hash: pin || '123456',
        is_active: true,
      };
      db.employees.push(newEmp);
      return NextResponse.json({ success: true, employee: newEmp, outletName: outlet.name });
    }

    if (action === 'SIGNUP_COMPANY') {
      if (process.env.NEXT_PUBLIC_ENABLE_COMPANY_SIGNUP === 'false') {
        return NextResponse.json(
          { error: 'Pendaftaran perusahaan publik sedang ditutup (Track 1 Internal Deployment).' },
          { status: 403 }
        );
      }
      const { companyName, adminName, adminEmail, adminPhone, adminPin, city = 'Jakarta', plan = 'TRIAL' } = body;
      if (!companyName || !adminName || !adminEmail) {
        return NextResponse.json(
          { error: 'Nama perusahaan, nama HR/Owner, dan email wajib diisi.' },
          { status: 400 }
        );
      }
      const slug = String(companyName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const ts = Date.now();
      const companyId = `comp-${ts}`;
      const inviteCode = `${slug.slice(0, 5).toUpperCase() || 'COMP'}-${String(ts).slice(-4)}`;

      const newCompany = {
        id: companyId,
        name: String(companyName).trim(),
        slug: `${slug || 'company'}-${Math.floor(10 + Math.random() * 89)}`,
        invite_code: inviteCode,
        subscription_plan: plan,
        max_employees: plan === 'ENTERPRISE' ? 250 : plan === 'PRO' ? 100 : 50,
        approval_status: 'PENDING_APPROVAL' as const,
        strict_device_binding: true,
        require_liveness_check: true,
        photo_storage_policy: 'ANOMALY_ONLY' as const,
        photo_retention_days: 45,
        approved_by_platform_at: null,
        created_at: new Date().toISOString(),
      };
      db.companies.push(newCompany);

      // Buat unit Head Office awal & akun HR Admin untuk tenant baru
      const outletId = `out-${ts}`;
      const joinCode = `HQ-${String(ts).slice(-4)}`;
      db.outlets.push({
        id: outletId,
        company_id: companyId,
        code: 'HQ-01',
        name: `Head Office ${String(companyName).trim()}`,
        category: 'Head Office',
        address: `${city}, Indonesia`,
        latitude: -6.2088,
        longitude: 106.8456,
        allowed_radius_meters: 80,
        timezone: city === 'Bali' || city === 'Makassar' ? 'Asia/Makassar' : 'Asia/Jakarta',
        join_code: joinCode,
        join_code_active: true,
        is_active: true,
        deleted_at: null,
        wifi_bssids: [],
      });

      const hrCode = `HR-${String(ts).slice(-3)}`;
      db.employees.push({
        id: `emp-hr-${ts}`,
        company_id: companyId,
        outlet_id: outletId,
        employee_code: hrCode,
        full_name: String(adminName).trim(),
        email: String(adminEmail).trim(),
        phone: String(adminPhone || ''),
        role: 'HR_ADMIN',
        position_title: 'HR Admin / Owner',
        account_status: 'ACTIVE',
        bound_device_id: null,
        pdp_consent_accepted: true,
        face_enrolled: false,
        annual_leave_quota: 12,
        annual_leave_used: 0,
        pin_hash: String(adminPin || 'HrAdmin#2026'),
        is_active: true,
      });

      db.auditLogs.unshift({
        id: `aud-${ts}`,
        company_id: companyId,
        actor_name: `${adminName} (${hrCode})`,
        event_type: 'COMPANY_REGISTERED',
        severity: 'INFO',
        description: `Pendaftaran perusahaan baru ${companyName} (${plan}) menunggu ACC Platform Owner.`,
        created_at: new Date().toISOString(),
      });

      return NextResponse.json({
        success: true,
        company: newCompany,
        hrCode,
        inviteCode,
        joinCode,
        message: `Perusahaan ${companyName} terdaftar! Kode HR Admin: ${hrCode} | Company Code: ${inviteCode} (Menunggu ACC Platform Owner).`,
      });
    }

    return NextResponse.json({ error: 'Aksi auth tidak valid.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan autentikasi.' }, { status: 500 });
  }
}
