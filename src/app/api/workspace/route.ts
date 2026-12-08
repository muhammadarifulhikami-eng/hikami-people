import { NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';

export async function GET() {
  const db = getDemoDb();
  return NextResponse.json({
    serverTime: new Date().toISOString(),
    signupEnabled: process.env.NEXT_PUBLIC_ENABLE_COMPANY_SIGNUP === 'true',
    companies: db.companies,
    outlets: db.outlets,
    shifts: db.shifts,
    employees: db.employees,
    attendanceLogs: db.attendanceLogs,
    leaveRequests: db.leaveRequests,
    overtimeRequests: db.overtimeRequests,
    shiftSwaps: db.shiftSwaps,
    deviceResets: db.deviceResets,
    profileChanges: db.profileChanges,
    timesheets: db.timesheets,
    reimbursements: db.reimbursements,
    cashAdvances: db.cashAdvances,
    ewaWithdrawals: db.ewaWithdrawals,
    assets: db.assets,
    onboardingTasks: db.onboardingTasks,
    performanceReviews: db.performanceReviews,
    applicants: db.applicants,
    announcements: db.announcements,
    auditLogs: db.auditLogs,
    paidPayrollIds: db.paidPayrollIds,
  });
}
