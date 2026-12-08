import { NextRequest, NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';
import { PhotoStoragePolicy } from '@/types/hikami';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { type } = body;
    const db = getDemoDb();
    const now = new Date().toISOString();

    if (type === 'REQUEST_DEVICE_RESET') {
      const { employeeId, newDeviceInfo, reason } = body;
      const emp = db.employees.find((e) => e.id === employeeId);
      if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });

      const newReq = {
        id: `dev-${Date.now()}`,
        company_id: emp.company_id,
        employee_id: emp.id,
        employee_name: emp.full_name,
        employee_code: emp.employee_code,
        old_device_id: emp.bound_device_id,
        new_device_info: newDeviceInfo || 'Perangkat Baru',
        reason: reason || 'Ganti HP',
        status: 'PENDING' as const,
        created_at: now,
      };
      db.deviceResets.unshift(newReq);
      return NextResponse.json({ success: true, request: newReq });
    }

    if (type === 'REVIEW_DEVICE_RESET') {
      const { id, action } = body as { id: string; action: 'APPROVE' | 'REJECT' };
      const item = db.deviceResets.find((d) => d.id === id);
      if (!item) return NextResponse.json({ error: 'Permintaan reset tidak ditemukan.' }, { status: 404 });

      item.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      if (action === 'APPROVE') {
        const emp = db.employees.find((e) => e.id === item.employee_id);
        if (emp) emp.bound_device_id = null;
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          company_id: item.company_id,
          actor_name: 'HR Admin',
          event_type: 'DEVICE_BINDING_RESET',
          severity: 'INFO',
          description: `Device Binding untuk ${item.employee_name} (${item.employee_code}) direset dalam 1 klik.`,
          created_at: now,
        });
      }
      return NextResponse.json({ success: true, request: item });
    }

    if (type === 'REVIEW_EMPLOYEE_ACCOUNT') {
      const { employeeId, action } = body as { employeeId: string; action: 'ACTIVE' | 'REJECTED' };
      const emp = db.employees.find((e) => e.id === employeeId);
      if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });
      emp.account_status = action;
      return NextResponse.json({ success: true, employee: emp });
    }

    if (type === 'REVIEW_SHIFT_SWAP') {
      const { id, action } = body as { id: string; action: 'APPROVED' | 'REJECTED' };
      const swap = db.shiftSwaps.find((s) => s.id === id);
      if (!swap) return NextResponse.json({ error: 'Pengajuan tukar shift tidak ditemukan.' }, { status: 404 });
      swap.status = action;
      return NextResponse.json({ success: true, swap });
    }

    if (type === 'UPDATE_PHOTO_POLICY') {
      const { companyId, policy } = body as { companyId: string; policy: PhotoStoragePolicy };
      const comp = db.companies.find((c) => c.id === companyId);
      if (!comp) return NextResponse.json({ error: 'Perusahaan tidak ditemukan.' }, { status: 404 });
      comp.photo_storage_policy = policy;
      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        company_id: comp.id,
        actor_name: 'HR Super Admin',
        event_type: 'PHOTO_POLICY_UPDATED',
        severity: 'INFO',
        description: `Kebijakan Foto diubah menjadi ${policy}.`,
        created_at: now,
      });
      return NextResponse.json({ success: true, company: comp });
    }

    if (type === 'PLATFORM_REVIEW_COMPANY') {
      const { companyId, approvalStatus, subscriptionPlan, maxEmployees } = body;
      const comp = db.companies.find((c) => c.id === companyId);
      if (!comp) return NextResponse.json({ error: 'Perusahaan tidak ditemukan.' }, { status: 404 });
      if (approvalStatus) comp.approval_status = approvalStatus;
      if (subscriptionPlan) comp.subscription_plan = subscriptionPlan;
      if (maxEmployees) comp.max_employees = Number(maxEmployees);
      if (approvalStatus === 'ACTIVE') {
        comp.approved_by_platform_at = now;
        if (!comp.invite_code) {
          comp.invite_code = `${comp.slug.slice(0, 4).toUpperCase()}-${Math.floor(1000 + Math.random() * 8999)}`;
        }
      }
      return NextResponse.json({ success: true, company: comp });
    }

    if (type === 'REQUEST_PROFILE_UPDATE') {
      const { employeeId, fullName, email, phone, positionTitle, facePhotoDataUrl } = body;
      const emp = db.employees.find((e) => e.id === employeeId);
      if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });

      const reqItem = {
        id: `prof-${Date.now()}`,
        company_id: emp.company_id,
        employee_id: emp.id,
        employee_name: emp.full_name,
        employee_code: emp.employee_code,
        requested_full_name: fullName || emp.full_name,
        requested_email: email || emp.email,
        requested_phone: phone || emp.phone,
        requested_position_title: positionTitle || emp.position_title,
        requested_face_photo_url: facePhotoDataUrl || null,
        status: 'PENDING' as const,
        created_at: now,
      };
      db.profileChanges.unshift(reqItem);
      return NextResponse.json({ success: true, request: reqItem });
    }

    if (type === 'REVIEW_PROFILE_UPDATE') {
      const { id, action } = body as { id: string; action: 'APPROVE' | 'REJECT' };
      const reqItem = db.profileChanges.find((p) => p.id === id);
      if (!reqItem) return NextResponse.json({ error: 'Pengajuan perubahan profil tidak ditemukan.' }, { status: 404 });

      reqItem.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      if (action === 'APPROVE') {
        const emp = db.employees.find((e) => e.id === reqItem.employee_id);
        if (emp) {
          if (reqItem.requested_full_name) emp.full_name = reqItem.requested_full_name;
          if (reqItem.requested_email) emp.email = reqItem.requested_email;
          if (reqItem.requested_phone) emp.phone = reqItem.requested_phone;
          if (reqItem.requested_position_title) emp.position_title = reqItem.requested_position_title;
          if (reqItem.requested_face_photo_url) {
            emp.avatar_url = reqItem.requested_face_photo_url;
            emp.face_enrolled = true;
          }
        }
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          company_id: reqItem.company_id,
          actor_name: 'HR Admin (Usna)',
          event_type: 'PROFILE_AND_FACE_UPDATED',
          severity: 'INFO',
          description: `Perubahan data/foto verifikasi wajah untuk ${reqItem.employee_name} (${reqItem.employee_code}) disetujui HR.`,
          created_at: now,
        });
      }
      return NextResponse.json({ success: true, request: reqItem });
    }

    return NextResponse.json({ error: 'Tipe aksi tidak didukung.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Gagal memproses aksi.' }, { status: 500 });
  }
}
