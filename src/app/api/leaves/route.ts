import { NextRequest, NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';
import { LeaveType } from '@/types/hikami';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      employeeId,
      leaveType,
      startDate,
      endDate,
      workingDays,
      reason,
      attachmentName,
      attachmentUrl,
      handoverPicId,
    } = body as {
      employeeId: string;
      leaveType: LeaveType;
      startDate: string;
      endDate: string;
      workingDays: number;
      reason: string;
      attachmentName?: string;
      attachmentUrl?: string;
      handoverPicId?: string;
    };

    if (leaveType === 'SAKIT' && !attachmentName) {
      return NextResponse.json(
        { error: 'Pengajuan Izin Sakit wajib melampirkan foto atau PDF Surat Dokter.' },
        { status: 400 }
      );
    }

    const db = getDemoDb();
    const emp = db.employees.find((e) => e.id === employeeId);
    if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });

    const outlet = db.outlets.find((o) => o.id === emp.outlet_id);
    const pic = handoverPicId ? db.employees.find((e) => e.id === handoverPicId) : null;

    const newReq = {
      id: `lv-${Date.now()}`,
      company_id: emp.company_id,
      outlet_id: emp.outlet_id,
      outlet_name: outlet?.name || 'Unit',
      employee_id: emp.id,
      employee_name: emp.full_name,
      employee_code: emp.employee_code,
      leave_type: leaveType,
      start_date: startDate,
      end_date: endDate,
      working_days: Math.max(1, Number(workingDays) || 1),
      reason,
      attachment_name: attachmentName || null,
      attachment_url: attachmentUrl || null,
      handover_pic_id: pic?.id || null,
      handover_pic_name: pic?.full_name || null,
      status: 'PENDING_MANAGER' as const,
      disposition_code: `DISP-HKM-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
      created_at: new Date().toISOString(),
    };

    db.leaveRequests.unshift(newReq);
    return NextResponse.json({ success: true, leaveRequest: newReq });
  } catch {
    return NextResponse.json({ error: 'Gagal mengajukan izin/cuti.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, action, actorRole, notes } = body as {
      id: string;
      action: 'APPROVE' | 'REJECT';
      actorRole: 'OUTLET_MANAGER' | 'HR_ADMIN';
      notes?: string;
    };

    const db = getDemoDb();
    const item = db.leaveRequests.find((l) => l.id === id);
    if (!item) return NextResponse.json({ error: 'Pengajuan tidak ditemukan.' }, { status: 404 });

    const now = new Date().toISOString();

    if (action === 'REJECT') {
      item.status = 'REJECTED';
      if (actorRole === 'OUTLET_MANAGER') {
        item.manager_approved_at = now;
        item.manager_notes = notes || 'Ditolak oleh Outlet Manager';
      } else {
        item.hr_approved_at = now;
        item.hr_notes = notes || 'Ditolak oleh HR Admin';
      }
      return NextResponse.json({ success: true, leaveRequest: item });
    }

    if (actorRole === 'OUTLET_MANAGER') {
      item.manager_approved_at = now;
      item.manager_notes = notes || 'Disetujui Level 1 oleh Outlet Manager';
      // Izin, Sakit, Izin Mendesak = FINAL on Manager approval (+ HR audit notification)
      if (item.leave_type === 'IZIN' || item.leave_type === 'SAKIT' || item.leave_type === 'IZIN_MENDESAK') {
        item.status = 'APPROVED';
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          company_id: item.company_id,
          actor_name: 'Outlet Manager',
          event_type: `FINAL_APPROVAL_${item.leave_type}`,
          severity: 'INFO',
          description: `${item.leave_type} atas nama ${item.employee_name} disetujui FINAL oleh Manager (Notifikasi Audit HR).`,
          created_at: now,
        });
      } else {
        // Cuti Tahunan forwarded to HR Level 2
        item.status = 'PENDING_HR';
      }
    } else if (actorRole === 'HR_ADMIN') {
      item.hr_approved_at = now;
      item.hr_notes = notes || 'Disetujui Final oleh HR Admin';
      item.status = 'APPROVED';
      if (item.leave_type === 'CUTI_TAHUNAN') {
        const emp = db.employees.find((e) => e.id === item.employee_id);
        if (emp) {
          emp.annual_leave_used += item.working_days;
        }
      }
    }

    return NextResponse.json({ success: true, leaveRequest: item });
  } catch {
    return NextResponse.json({ error: 'Gagal memproses persetujuan.' }, { status: 500 });
  }
}
