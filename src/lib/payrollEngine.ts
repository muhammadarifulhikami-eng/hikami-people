import { Employee, OvertimeRequest, ReimbursementRequest, CashAdvanceRequest } from '@/types/hikami';

export interface PayrollSlip {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  positionTitle: string;
  ptkpStatus: string;
  baseSalary: number;
  fixedAllowance: number;
  mealTransportPay: number;
  overtimePay: number;
  reimbursementPay: number;
  grossIncome: number;
  pph21TerRate: number;
  pph21Tax: number;
  bpjsKesEmployee: number;
  bpjsKesCompany: number;
  bpjsTkEmployee: number;
  bpjsTkCompany: number;
  lateDeduction: number;
  alphaDeduction: number;
  cashAdvanceDeduction: number;
  ewaDeduction: number;
  netTakeHomePay: number;
}

// PP 58/2023 PPh 21 TER Category A simplified progressive bracket
export function getTerRate(grossIncome: number, ptkp: string): number {
  const isK2or3 = ptkp === 'K/2' || ptkp === 'K/3';
  if (grossIncome <= 5400000) return 0;
  if (grossIncome <= 6500000) return isK2or3 ? 0.005 : 0.01;
  if (grossIncome <= 8500000) return isK2or3 ? 0.0125 : 0.0175;
  if (grossIncome <= 12000000) return isK2or3 ? 0.025 : 0.035;
  if (grossIncome <= 20000000) return 0.06;
  return 0.09;
}

// UU Cipta Kerja Overtime Formula: Hourly = 1/173 * (Base + Fixed Allowance)
// First hour = 1.5x, subsequent hours = 2x
export function calculateDepnakerOvertimePay(baseSalary: number, fixedAllowance: number, hours: number): number {
  if (hours <= 0) return 0;
  const hourlyWage = (baseSalary + fixedAllowance) / 173;
  const firstHour = Math.min(1, hours) * 1.5 * hourlyWage;
  const remainingHours = Math.max(0, hours - 1) * 2.0 * hourlyWage;
  return Math.round(firstHour + remainingHours);
}

export function computeEmployeePayroll(
  emp: Employee,
  attendanceDays: number,
  approvedOvertimes: OvertimeRequest[],
  approvedReimbursements: ReimbursementRequest[],
  approvedAdvances: CashAdvanceRequest[],
  ewaAmount: number,
  attendanceStats?: { totalLateMinutes?: number; alphaDays?: number }
): PayrollSlip {
  const baseSalary = emp.base_salary ?? 5500000;
  const fixedAllowance = emp.allowance_fixed ?? 1000000;
  const dailyMealTransport = emp.meal_transport_daily ?? 50000;
  const mealTransportPay = Math.max(0, attendanceDays) * dailyMealTransport;

  const otHours = approvedOvertimes
    .filter((o) => o.employee_id === emp.id && o.status === 'APPROVED')
    .reduce((sum, o) => sum + o.duration_hours, 0);
  const overtimePay = calculateDepnakerOvertimePay(baseSalary, fixedAllowance, otHours);

  const reimbursementPay = approvedReimbursements
    .filter((r) => r.employee_id === emp.id && r.status === 'APPROVED')
    .reduce((sum, r) => sum + r.amount, 0);

  // Potongan Kehadiran:
  // - Telat: Rp 1.000 per menit terlambat
  // - Tanpa Keterangan (Alpa): prorata harian (Gaji Pokok + Tunj. Tetap) / 26 hari
  const totalLateMinutes = Math.max(0, attendanceStats?.totalLateMinutes ?? 0);
  const alphaDays = Math.max(0, attendanceStats?.alphaDays ?? 0);
  const lateDeduction = totalLateMinutes * 1000;
  const alphaDeduction = Math.round(((baseSalary + fixedAllowance) / 26) * alphaDays);

  const grossIncome = Math.max(0, baseSalary + fixedAllowance + mealTransportPay + overtimePay - lateDeduction - alphaDeduction);
  const ptkpStatus = emp.ptkp_status || 'TK/0';
  const pph21TerRate = getTerRate(grossIncome, ptkpStatus);
  const pph21Tax = Math.round(grossIncome * pph21TerRate);

  const bpjsBase = Math.min(baseSalary + fixedAllowance, 12000000);
  const bpjsKesEmployee = Math.round(bpjsBase * 0.01);
  const bpjsKesCompany = Math.round(bpjsBase * 0.04);

  const jpBase = Math.min(baseSalary + fixedAllowance, 10042300);
  const bpjsTkEmployee = Math.round(bpjsBase * 0.02 + jpBase * 0.01); // JHT 2% + JP 1%
  const bpjsTkCompany = Math.round(bpjsBase * (0.037 + 0.0024 + 0.003) + jpBase * 0.02); // JHT 3.7% + JKK + JKM + JP 2%

  const cashAdvanceDeduction = approvedAdvances
    .filter((a) => a.employee_id === emp.id && a.status === 'APPROVED')
    .reduce((sum, a) => sum + a.monthly_deduction, 0);

  const netTakeHomePay = Math.max(
    0,
    grossIncome + reimbursementPay - pph21Tax - bpjsKesEmployee - bpjsTkEmployee - cashAdvanceDeduction - ewaAmount
  );

  return {
    employeeId: emp.id,
    employeeCode: emp.employee_code,
    fullName: emp.full_name,
    positionTitle: emp.position_title,
    ptkpStatus,
    baseSalary,
    fixedAllowance,
    mealTransportPay,
    overtimePay,
    reimbursementPay,
    grossIncome,
    pph21TerRate,
    pph21Tax,
    bpjsKesEmployee,
    bpjsKesCompany,
    bpjsTkEmployee,
    bpjsTkCompany,
    lateDeduction,
    alphaDeduction,
    cashAdvanceDeduction,
    ewaDeduction: ewaAmount,
    netTakeHomePay,
  };
}
