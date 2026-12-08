import { NextRequest, NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { employeeId, overtimeDate, startTime, endTime, reason } = body;

    const db = getDemoDb();
    const emp = db.employees.find((e) => e.id === employeeId);
    if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });

    const [sh, sm] = String(startTime).split(':').map(Number);
    const [eh, em] = String(endTime).split(':').map(Number);
    let diffMins = eh * 60 + em - (sh * 60 + sm);
    if (diffMins <= 0) diffMins += 24 * 60;
    const durationHours = Math.round((diffMins / 60) * 10) / 10;

    const outlet = db.outlets.find((o) => o.id === emp.outlet_id);
    const newOt = {
      id: `ot-${Date.now()}`,
      company_id: emp.company_id,
      outlet_id: emp.outlet_id,
      outlet_name: outlet?.name || 'Unit',
      employee_id: emp.id,
      employee_name: emp.full_name,
      employee_code: emp.employee_code,
      overtime_date: overtimeDate,
      start_time: startTime,
      end_time: endTime,
      duration_hours: durationHours,
      reason,
      status: 'PENDING_MANAGER' as const,
      created_at: new Date().toISOString(),
    };

    db.overtimeRequests.unshift(newOt);
    return NextResponse.json({ success: true, overtimeRequest: newOt });
  } catch {
    return NextResponse.json({ error: 'Gagal mengajukan lembur.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, action, actorRole } = await req.json();
    const db = getDemoDb();
    const item = db.overtimeRequests.find((o) => o.id === id);
    if (!item) return NextResponse.json({ error: 'Data lembur tidak ditemukan.' }, { status: 404 });

    const now = new Date().toISOString();
    if (action === 'REJECT') {
      item.status = 'REJECTED';
      return NextResponse.json({ success: true, overtimeRequest: item });
    }

    if (actorRole === 'OUTLET_MANAGER') {
      item.manager_approved_at = now;
      item.status = 'PENDING_HR';
    } else if (actorRole === 'HR_ADMIN') {
      item.hr_approved_at = now;
      item.status = 'APPROVED';
    }

    return NextResponse.json({ success: true, overtimeRequest: item });
  } catch {
    return NextResponse.json({ error: 'Gagal memproses lembur.' }, { status: 500 });
  }
}
