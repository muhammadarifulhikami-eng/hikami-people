import { NextRequest, NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';
import { computeEmployeePayroll } from '@/lib/payrollEngine';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;
    const db = getDemoDb();
    const now = new Date().toISOString();

    if (action === 'RUN_PAYROLL') {
      const staff = db.employees.filter((e) => e.role === 'EMPLOYEE' && e.is_active);
      const dates30: string[] = [];
      for (let d = 29; d >= 0; d--) {
        dates30.push(new Date(Date.now() - d * 86400000).toISOString().slice(0, 10));
      }
      const slips = staff.map((emp) => {
        const empLogs = db.attendanceLogs.filter((l) => l.employee_id === emp.id && l.attendance_type === 'CLOCK_IN');
        const presentDates = new Set(empLogs.map((l) => l.local_date));
        const days = presentDates.size;
        const totalLateMinutes = empLogs.reduce((s, l) => s + (l.late_minutes || 0), 0);
        const empLeaves = db.leaveRequests.filter((lv) => lv.employee_id === emp.id);
        let alphaDays = 0;
        dates30.forEach((dt) => {
          if (presentDates.has(dt)) return;
          const hasLeave = empLeaves.some((lv) => dt >= lv.start_date && dt <= lv.end_date);
          if (!hasLeave) alphaDays++;
        });
        const ewaTotal = db.ewaWithdrawals
          .filter((w) => w.employee_id === emp.id)
          .reduce((s, w) => s + w.amount, 0);
        return computeEmployeePayroll(
          emp,
          days,
          db.overtimeRequests,
          db.reimbursements,
          db.cashAdvances,
          ewaTotal,
          { totalLateMinutes, alphaDays }
        );
      });
      return NextResponse.json({ success: true, slips, paidPayrollIds: db.paidPayrollIds });
    }

    if (action === 'MARK_PAYROLL_PAID') {
      const { employeeIds = [] } = body as { employeeIds?: string[] };
      employeeIds.forEach((id) => {
        if (!db.paidPayrollIds.includes(id)) db.paidPayrollIds.push(id);
      });
      db.auditLogs.unshift({
        id: `aud-pay-${Date.now()}`,
        company_id: 'comp-inara-001',
        actor_name: 'HR & Payroll Admin',
        event_type: 'PAYROLL_MARKED_PAID',
        severity: 'INFO',
        description: `Menandai ${employeeIds.length} slip gaji sebagai PAID (Sudah Dibayar).`,
        created_at: now,
      });
      return NextResponse.json({ success: true, paidPayrollIds: db.paidPayrollIds });
    }

    if (action === 'SUBMIT_TIMESHEET') {
      const { employeeId, projectName, clientName, workDate, hours, notes } = body;
      const emp = db.employees.find((e) => e.id === employeeId);
      if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });
      const entry = {
        id: `ts-${Date.now()}`,
        employee_id: emp.id,
        employee_name: emp.full_name,
        project_name: projectName,
        client_name: clientName || 'Internal',
        work_date: workDate || now.slice(0, 10),
        hours: Number(hours) || 1,
        notes: notes || '',
      };
      db.timesheets.unshift(entry);
      return NextResponse.json({ success: true, entry });
    }

    if (action === 'SUBMIT_REIMBURSEMENT') {
      const { employeeId, category, amount, description, receiptName } = body;
      if (!receiptName) {
        return NextResponse.json(
          { error: 'Pengajuan Reimburse wajib melampirkan foto/PDF struk bukti pembayaran.' },
          { status: 400 }
        );
      }
      const emp = db.employees.find((e) => e.id === employeeId);
      if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });
      const item = {
        id: `rmb-${Date.now()}`,
        company_id: emp.company_id,
        employee_id: emp.id,
        employee_name: emp.full_name,
        employee_code: emp.employee_code,
        category: category || 'OPERASIONAL',
        amount: Number(amount) || 0,
        description: description || '',
        receipt_name: receiptName || null,
        status: 'PENDING' as const,
        created_at: now,
      };
      db.reimbursements.unshift(item);
      return NextResponse.json({ success: true, item });
    }

    if (action === 'REVIEW_REIMBURSEMENT') {
      const { id, status } = body;
      const item = db.reimbursements.find((r) => r.id === id);
      if (!item) return NextResponse.json({ error: 'Klaim tidak ditemukan.' }, { status: 404 });
      item.status = status;
      return NextResponse.json({ success: true, item });
    }

    if (action === 'SUBMIT_CASH_ADVANCE') {
      const { employeeId, amount, installmentMonths, reason } = body;
      const emp = db.employees.find((e) => e.id === employeeId);
      if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });
      const amt = Number(amount) || 0;
      const months = Math.max(1, Number(installmentMonths) || 1);
      const item = {
        id: `adv-${Date.now()}`,
        company_id: emp.company_id,
        employee_id: emp.id,
        employee_name: emp.full_name,
        employee_code: emp.employee_code,
        amount: amt,
        installment_months: months,
        monthly_deduction: Math.round(amt / months),
        reason: reason || '',
        status: 'PENDING' as const,
        created_at: now,
      };
      db.cashAdvances.unshift(item);
      return NextResponse.json({ success: true, item });
    }

    if (action === 'REVIEW_CASH_ADVANCE') {
      const { id, status } = body;
      const item = db.cashAdvances.find((a) => a.id === id);
      if (!item) return NextResponse.json({ error: 'Kasbon tidak ditemukan.' }, { status: 404 });
      item.status = status;
      return NextResponse.json({ success: true, item });
    }

    if (action === 'REQUEST_EWA') {
      const { employeeId, amount } = body;
      const emp = db.employees.find((e) => e.id === employeeId);
      if (!emp) return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });
      const reqAmt = Number(amount) || 0;
      const maxEarned = Math.round((emp.base_salary ?? 5500000) * 0.4);
      if (reqAmt <= 0 || reqAmt > maxEarned) {
        return NextResponse.json(
          { error: `Maksimal tarik gaji berjalan (EWA) adalah Rp ${maxEarned.toLocaleString('id-ID')}.` },
          { status: 400 }
        );
      }
      const item = {
        id: `ewa-${Date.now()}`,
        employee_id: emp.id,
        employee_name: emp.full_name,
        amount: reqAmt,
        fee: 10000,
        created_at: now,
      };
      db.ewaWithdrawals.unshift(item);
      return NextResponse.json({ success: true, item });
    }

    if (action === 'CREATE_ANNOUNCEMENT') {
      const { title, content, pollQuestion, pollOptions } = body;
      const item = {
        id: `ann-${Date.now()}`,
        title,
        content,
        author: 'Usna — HR Manager Inara Group',
        created_at: now,
        read_by_ids: [],
        poll_question: pollQuestion || undefined,
        poll_options: Array.isArray(pollOptions)
          ? pollOptions.filter(Boolean).map((label: string) => ({ label, votes: 0 }))
          : undefined,
      };
      db.announcements.unshift(item);
      return NextResponse.json({ success: true, item });
    }

    if (action === 'MARK_ANNOUNCEMENT_READ') {
      const { id, employeeId } = body;
      const ann = db.announcements.find((a) => a.id === id);
      if (ann && !ann.read_by_ids.includes(employeeId)) {
        ann.read_by_ids.push(employeeId);
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'VOTE_POLL') {
      const { id, optionIndex } = body;
      const ann = db.announcements.find((a) => a.id === id);
      if (ann?.poll_options?.[optionIndex]) {
        ann.poll_options[optionIndex].votes += 1;
      }
      return NextResponse.json({ success: true, ann });
    }

    if (action === 'TOGGLE_ONBOARDING_TASK') {
      const { id } = body;
      const task = db.onboardingTasks.find((t) => t.id === id);
      if (task) task.completed = !task.completed;
      return NextResponse.json({ success: true, task });
    }

    if (action === 'UPDATE_APPLICANT_STAGE') {
      const { id, stage } = body;
      const app = db.applicants.find((a) => a.id === id);
      if (!app) return NextResponse.json({ error: 'Pelamar tidak ditemukan.' }, { status: 404 });
      app.stage = stage;
      if (stage === 'HIRED') {
        const nextNum = 101 + db.employees.filter((e) => e.role === 'EMPLOYEE').length;
        db.employees.push({
          id: `emp-${nextNum}`,
          company_id: 'comp-inara-001',
          outlet_id: app.target_outlet_id,
          employee_code: `EMP-${nextNum}`,
          full_name: app.full_name,
          email: app.email,
          phone: app.phone,
          role: 'EMPLOYEE',
          position_title: app.position_applied,
          account_status: 'ACTIVE',
          bound_device_id: null,
          pdp_consent_accepted: true,
          face_enrolled: false,
          annual_leave_quota: 12,
          annual_leave_used: 0,
          base_salary: 5500000,
          allowance_fixed: 1000000,
          meal_transport_daily: 50000,
          ptkp_status: 'TK/0',
          contract_type: 'PKWT',
          contract_end_date: '2027-12-31',
          pin_hash: '123456',
          is_active: true,
        });
      }
      return NextResponse.json({ success: true, applicant: app });
    }

    if (action === 'SYNC_FINGERPRINT_MACHINE') {
      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        company_id: 'comp-inara-001',
        actor_name: 'Fingerprint Cloud Middleware (ZKTeco)',
        event_type: 'FINGERPRINT_SYNC_OK',
        severity: 'INFO',
        description: 'Sinkronisasi log mesin ZKTeco/Solution (HQ-HO & KIT-HO) ke cloud berhasil.',
        created_at: now,
      });
      return NextResponse.json({ success: true, syncedRecords: 14 });
    }

    if (action === 'SUBMIT_SHIFT_SWAP') {
      const { employeeId, targetEmployeeId, swapDate, fromShift, toShift, reason } = body;
      const reqEmp = db.employees.find((e) => e.id === employeeId);
      const tgtEmp = db.employees.find((e) => e.id === targetEmployeeId);
      if (!reqEmp || !tgtEmp) {
        return NextResponse.json({ error: 'Karyawan atau rekan tujuan tukar shift tidak ditemukan.' }, { status: 404 });
      }
      const swapItem = {
        id: `swp-${Date.now()}`,
        company_id: reqEmp.company_id,
        outlet_id: reqEmp.outlet_id,
        requester_id: reqEmp.id,
        requester_name: reqEmp.full_name,
        target_employee_id: tgtEmp.id,
        target_employee_name: tgtEmp.full_name,
        swap_date: swapDate || now.slice(0, 10),
        from_shift: fromShift || 'Shift Pagi (08:00-17:00)',
        to_shift: toShift || 'Shift Siang (14:00-22:00)',
        reason: reason || 'Keperluan tukar jadwal shift',
        status: 'PENDING_MANAGER' as const,
        created_at: now,
      };
      db.shiftSwaps.unshift(swapItem);
      return NextResponse.json({ success: true, swap: swapItem });
    }

    return NextResponse.json({ error: 'Aksi HRIS tidak valid.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Gagal memproses operasi HRIS.' }, { status: 500 });
  }
}
