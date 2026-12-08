import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { AttendanceLog, Employee, JobApplicant, LeaveRequest, Outlet, OvertimeRequest } from '@/types/hikami';
import { computeEmployeePayroll, PayrollSlip } from './payrollEngine';

export function downloadPayslipPdf(slip: PayrollSlip, periodLabel = 'Desember 2026') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFontSize(17);
  doc.text('INARA GROUP — SLIP GAJI DIGITAL (TERENKRIPSI)', 14, 16);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text(`Periode: ${periodLabel} | PTKP: ${slip.ptkpStatus} | Hikami Attend Payroll`, 14, 25);

  const fmt = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  let y = 46;
  const lines: Array<[string, string]> = [
    ['Nama / NIK', `${slip.fullName} (${slip.employeeCode})`],
    ['Jabatan', slip.positionTitle],
    ['Gaji Pokok', fmt(slip.baseSalary)],
    ['Tunjangan Tetap', fmt(slip.fixedAllowance)],
    ['Uang Makan & Transport (Hadir)', fmt(slip.mealTransportPay)],
    ['Upah Lembur (UU Cipta Kerja)', fmt(slip.overtimePay)],
    ['Reimbursement (Approved)', fmt(slip.reimbursementPay)],
    ['Potongan PPh 21 (TER ' + (slip.pph21TerRate * 100).toFixed(2) + '%)', `- ${fmt(slip.pph21Tax)}`],
    ['Potongan BPJS Kesehatan (1%)', `- ${fmt(slip.bpjsKesEmployee)}`],
    ['Potongan BPJS TK (JHT 2% + JP 1%)', `- ${fmt(slip.bpjsTkEmployee)}`],
    ['Cicilan Kasbon / EWA', `- ${fmt(slip.cashAdvanceDeduction + slip.ewaDeduction)}`],
  ];

  lines.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 115, y);
    y += 9;
  });

  doc.setFillColor(16, 185, 129);
  doc.rect(14, y + 4, 182, 14, 'F');
  doc.setTextColor(10, 22, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('TAKE HOME PAY (BERSIH)', 20, y + 13);
  doc.text(fmt(slip.netTakeHomePay), 125, y + 13);

  doc.save(`Slip_Gaji_${slip.employeeCode}_${periodLabel.replace(/\s+/g, '_')}.pdf`);
}

export function downloadEmploymentLetterPdf(params: {
  fullName: string;
  employeeCode: string;
  positionTitle: string;
  division: string;
  workplace: string;
  joinDate: string;
  tenureText: string;
}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const now = new Date();
  const docNo = `001/SKB-HR/INARA/${now.getFullYear()}/${params.employeeCode}`;

  // Kop Surat Profesional Inara Group
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setFillColor(56, 189, 248);
  doc.rect(0, 38, 210, 1.8, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('PT INARA GROUP NUSANTARA', 18, 16);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Head Office: Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan', 18, 24);
  doc.text('Email: hr@inaragroup.id  |  Sistem HRIS Terverifikasi: Hikami Attend', 18, 30);

  // Judul Surat
  doc.setTextColor(10, 22, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('SURAT KETERANGAN BEKERJA', 105, 56, { align: 'center' });
  doc.setLineWidth(0.5);
  doc.line(68, 58, 142, 58);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Nomor: ${docNo}`, 105, 64, { align: 'center' });

  // Pembukaan
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(
    'Yang bertanda tangan di bawah ini, HR Manager PT Inara Group Nusantara, dengan ini menerangkan dengan sebenarnya bahwa:',
    20,
    80,
    { maxWidth: 170, lineHeightFactor: 1.45 }
  );

  // Kotak Data Karyawan
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(20, 94, 170, 74, 3, 3, 'FD');

  const rows: Array<[string, string]> = [
    ['Nama Lengkap', params.fullName],
    ['NIK / ID Karyawan', params.employeeCode],
    ['Jabatan', params.positionTitle],
    ['Divisi / Departemen', params.division],
    ['Unit / Tempat Bekerja', params.workplace],
    ['Tanggal Mulai Bekerja', params.joinDate],
    ['Masa Kerja', params.tenureText],
    ['Status Kepegawaian', 'Aktif Bekerja'],
  ];

  let y = 104;
  rows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(k, 26, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`:  ${v}`, 78, y);
    y += 8;
  });

  // Penutup
  doc.setFontSize(11);
  doc.text(
    'Adalah benar karyawan aktif yang tercatat pada sistem kepegawaian PT Inara Group Nusantara dan selama bekerja menunjukkan dedikasi serta kinerja yang baik. Surat keterangan ini diterbitkan untuk dipergunakan sebagaimana mestinya.',
    20,
    182,
    { maxWidth: 170, lineHeightFactor: 1.5 }
  );

  // Tanda Tangan
  const dateFormatted = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  doc.text(`Jakarta, ${dateFormatted}`, 132, 214);
  doc.text('PT Inara Group Nusantara', 132, 220);

  doc.setDrawColor(56, 189, 248);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(16, 185, 129);
  doc.text('[Ditandatangani Secara Elektronik]', 132, 236);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Usna', 132, 248);
  doc.setLineWidth(0.3);
  doc.line(132, 249.5, 178, 249.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('HR Manager / Super Admin', 132, 255);

  doc.save(`Surat_Keterangan_Bekerja_${params.employeeCode}.pdf`);
}

export function downloadForm1721A1Pdf(slip: PayrollSlip, taxYear = '2026') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('BUKTI PEMOTONGAN PAJAK PENGHASILAN PASAL 21 (1721-A1)', 14, 15);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Tahun Pajak: ${taxYear} | Pemotong: PT Inara Group Nusantara | Skema TER PP 58/2023`, 14, 24);

  const fmt = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  let y = 46;
  const rows: Array<[string, string]> = [
    ['Nama Penerima Penghasilan', `${slip.fullName} (${slip.employeeCode})`],
    ['Jabatan', slip.positionTitle],
    ['Status PTKP', slip.ptkpStatus],
    ['Penghasilan Bruto Setahun (12x)', fmt(slip.grossIncome * 12)],
    ['Biaya Jabatan & Iuran Pensiun/JHT (12x)', fmt((slip.bpjsTkEmployee + 500000) * 12)],
    ['Penghasilan Neto Setahun', fmt(Math.max(0, (slip.grossIncome - slip.bpjsTkEmployee - 500000) * 12))],
    ['Tarif Efektif Rata-Rata (TER)', `${(slip.pph21TerRate * 100).toFixed(2)}%`],
    ['PPh 21 Dipotong Setahun (12x)', fmt(slip.pph21Tax * 12)],
  ];
  rows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`: ${v}`, 102, y);
    y += 9;
  });

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Dokumen pajak elektronik ini dihasilkan otomatis oleh Hikami Attend Payroll Engine.', 16, y + 14);
  doc.save(`Bukti_Potong_1721A1_${slip.employeeCode}_${taxYear}.pdf`);
}

export async function downloadDispositionPdf(leave: LeaveRequest) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const qrPayload = JSON.stringify({
    code: leave.disposition_code,
    nik: leave.employee_code,
    type: leave.leave_type,
    status: leave.status,
    dates: `${leave.start_date} s/d ${leave.end_date}`,
  });
  const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 180, margin: 1 });

  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFontSize(18);
  doc.text('HIKAMI PEOPLE — LEMBAR DISPOSISI DIGITAL', 16, 17);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text(`Kode Disposisi: ${leave.disposition_code} | Zero-Trust Verified`, 16, 26);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  let y = 50;
  const rows: Array<[string, string]> = [
    ['Nama Karyawan', `${leave.employee_name || '-'} (${leave.employee_code || '-'})`],
    ['Unit / Outlet', leave.outlet_name || '-'],
    ['Jenis Pengajuan', leave.leave_type.replace(/_/g, ' ')],
    ['Tanggal Mulai - Selesai', `${leave.start_date} s/d ${leave.end_date} (${leave.working_days} hari kerja)`],
    ['Alasan', leave.reason],
    ['Rekan Pengganti (PIC)', leave.handover_pic_name || '-'],
    ['Lampiran Dokumen', leave.attachment_name || 'Tidak ada'],
    ['Status Persetujuan', leave.status],
    ['ACC Level 1 (Manager)', leave.manager_approved_at ? new Date(leave.manager_approved_at).toLocaleString('id-ID') : 'Menunggu'],
    ['ACC Level 2 (HR Admin)', leave.hr_approved_at ? new Date(leave.hr_approved_at).toLocaleString('id-ID') : leave.leave_type === 'CUTI_TAHUNAN' ? 'Menunggu' : 'Final di Level 1'],
  ];

  rows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`: ${val}`, 76, y, { maxWidth: 118 });
    y += 10;
  });

  doc.addImage(qrDataUrl, 'PNG', 155, 165, 38, 38);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Scan QR untuk verifikasi keaslian disposisi.', 145, 208);

  doc.save(`${leave.disposition_code}.pdf`);
}

type DayStatusCode = 'H' | 'T' | 'C' | 'S' | 'I' | 'TK';

const STATUS_STYLE: Record<DayStatusCode, { bg: string; fg: string; label: string }> = {
  H: { bg: 'FFD1FAE5', fg: 'FF065F46', label: 'Hadir' },
  T: { bg: 'FFFEF3C7', fg: 'FF92400E', label: 'Telat' },
  C: { bg: 'FFDBEAFE', fg: 'FF1E40AF', label: 'Cuti' },
  S: { bg: 'FFEDE9FE', fg: 'FF5B21B6', label: 'Sakit' },
  I: { bg: 'FFCCFBF1', fg: 'FF115E59', label: 'Izin' },
  TK: { bg: 'FFFEE2E2', fg: 'FF991B1B', label: 'Tanpa Keterangan' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
};

function colLetter(colNum: number): string {
  let letter = '';
  let n = colNum;
  while (n > 0) {
    const mod = (n - 1) % 26;
    letter = String.fromCharCode(65 + mod) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

function styleHeaderRow(row: ExcelJS.Row, bgArgb: string, fgArgb = 'FFFFFFFF') {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: fgArgb } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  });
}

function addBannerTitle(
  ws: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string,
  bannerColor = 'FF0F172A'
) {
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bannerColor } };
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = subtitle;
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF0369A1' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 22;
}

export async function exportPayrollExcel(
  rawLogs: AttendanceLog[],
  rawOvertimes: OvertimeRequest[],
  rawLeaves: LeaveRequest[],
  employees: Employee[] = [],
  outlets: Outlet[] = [],
  scope = 'ALL'
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Hikami People — Inara Group HRIS';
  wb.created = new Date();

  // Determine allowed outlet IDs based on scope: ALL | GROUP_HO | GROUP_OUTLET | specific outletId
  const hoOutletIds = new Set(outlets.filter((o) => o.code.endsWith('-HO')).map((o) => o.id));
  const fbOutletIds = new Set(outlets.filter((o) => !o.code.endsWith('-HO')).map((o) => o.id));
  const matchesOutlet = (outletId: string) => {
    if (!scope || scope === 'ALL') return true;
    if (scope === 'GROUP_HO') return hoOutletIds.has(outletId);
    if (scope === 'GROUP_OUTLET') return fbOutletIds.has(outletId);
    return outletId === scope;
  };

  const scopeLabel =
    scope === 'ALL'
      ? 'Keseluruhan Unit'
      : scope === 'GROUP_HO'
      ? 'Khusus Kantor & HO'
      : scope === 'GROUP_OUTLET'
      ? 'Khusus Outlet F&B'
      : outlets.find((o) => o.id === scope)?.name || scope;

  const logs = rawLogs.filter((l) => matchesOutlet(l.outlet_id));
  const overtimes = rawOvertimes.filter((o) => matchesOutlet(o.outlet_id));
  const leaves = rawLeaves.filter((lv) => matchesOutlet(lv.outlet_id));

  // Build last 30 days ISO array (oldest -> today)
  const dates30: string[] = [];
  for (let d = 29; d >= 0; d--) {
    dates30.push(new Date(Date.now() - d * 86400000).toISOString().slice(0, 10));
  }

  // Resolve list of staff filtered by scope
  const outletMap = new Map(outlets.map((o) => [o.id, `${o.code} — ${o.name}`]));
  let staffList = employees.filter((e) => e.role === 'EMPLOYEE' && matchesOutlet(e.outlet_id));
  if (staffList.length === 0) {
    const seen = new Map<string, { id: string; code: string; name: string; outlet: string }>();
    logs.forEach((l) => {
      if (!seen.has(l.employee_id)) {
        seen.set(l.employee_id, {
          id: l.employee_id,
          code: l.employee_code || l.employee_id,
          name: l.employee_name || '-',
          outlet: l.outlet_name || '-',
        });
      }
    });
    staffList = Array.from(seen.values()).map((s) => ({
      id: s.id,
      company_id: '',
      outlet_id: '',
      employee_code: s.code,
      full_name: s.name,
      email: '',
      phone: '',
      role: 'EMPLOYEE',
      position_title: s.outlet,
      account_status: 'ACTIVE',
      bound_device_id: null,
      pdp_consent_accepted: true,
      face_enrolled: true,
      avatar_url: null,
      annual_leave_quota: 12,
      annual_leave_used: 0,
      roaming_allowed: false,
      address: '',
      npwp: '',
      bank_name: '',
      bank_account: '',
      ptkp_status: 'TK/0',
      contract_type: 'PKWTT',
      contract_end_date: null,
      join_date: '',
      base_salary: 0,
      allowance_fixed: 0,
      meal_transport_daily: 0,
      pin_hash: '',
      is_active: true,
    }));
  }

  // Index logs and leaves by (employee_id, date)
  const logByEmpDate = new Map<string, AttendanceLog>();
  logs.forEach((l) => {
    if (l.attendance_type === 'CLOCK_IN') {
      const key = `${l.employee_id}__${l.local_date}`;
      if (!logByEmpDate.has(key)) logByEmpDate.set(key, l);
    }
  });

  const leaveByEmpDate = new Map<string, LeaveRequest>();
  leaves.forEach((lv) => {
    dates30.forEach((dt) => {
      if (dt >= lv.start_date && dt <= lv.end_date) {
        leaveByEmpDate.set(`${lv.employee_id}__${dt}`, lv);
      }
    });
  });

  // Compute per-employee 30-day metrics
  const empSummaries = staffList.map((emp) => {
    const unitLabel = outletMap.get(emp.outlet_id) || emp.position_title || '-';
    let hadir = 0;
    let telat = 0;
    let cuti = 0;
    let sakit = 0;
    let izin = 0;
    let tanpaKet = 0;
    let totalLateMin = 0;

    const dailyCodes: DayStatusCode[] = dates30.map((dt) => {
      const key = `${emp.id}__${dt}`;
      const log = logByEmpDate.get(key);
      if (log) {
        if (log.is_late) {
          telat++;
          totalLateMin += log.late_minutes || 0;
          return 'T';
        }
        hadir++;
        return 'H';
      }
      const lv = leaveByEmpDate.get(key);
      if (lv) {
        if (lv.leave_type === 'CUTI_TAHUNAN') {
          cuti++;
          return 'C';
        }
        if (lv.leave_type === 'SAKIT') {
          sakit++;
          return 'S';
        }
        izin++;
        return 'I';
      }
      tanpaKet++;
      return 'TK';
    });

    const otHours = overtimes
      .filter((o) => o.employee_id === emp.id && o.status === 'APPROVED')
      .reduce((s, o) => s + o.duration_hours, 0);

    const rate = Math.round(((hadir + telat) / dates30.length) * 100);

    return {
      emp,
      unitLabel,
      dailyCodes,
      hadir,
      telat,
      totalLateMin,
      cuti,
      sakit,
      izin,
      tanpaKet,
      otHours,
      rate,
    };
  });

  // =========================================================================
  // SHEET 1: MATRIKS ABSENSI 30 HARI (BERWARNA)
  // =========================================================================
  const wsMatrix = wb.addWorksheet('Matriks_30_Hari', {
    views: [{ state: 'frozen', xSplit: 4, ySplit: 5 }],
  });
  const matrixCols = 4 + dates30.length + 8;
  addBannerTitle(
    wsMatrix,
    matrixCols,
    'INARA GROUP — MATRIKS ABSENSI HARIAN 30 HARI (HIKAMI PEOPLE)',
    `Cakupan: ${scopeLabel}  |  Periode: ${dates30[0]} s/d ${dates30[dates30.length - 1]}  |  Total: ${empSummaries.length} Karyawan`,
    'FF0A1628'
  );

  // Row 3: Legend Badges
  const legendRow = wsMatrix.getRow(3);
  legendRow.height = 22;
  wsMatrix.getCell(3, 1).value = 'LEGENDA:';
  wsMatrix.getCell(3, 1).font = { bold: true, size: 9, color: { argb: 'FF334155' } };
  const legendItems: { col: number; code: DayStatusCode; text: string }[] = [
    { col: 2, code: 'H', text: 'H = Hadir' },
    { col: 3, code: 'T', text: 'T = Telat' },
    { col: 4, code: 'C', text: 'C = Cuti' },
    { col: 5, code: 'S', text: 'S = Sakit' },
    { col: 6, code: 'I', text: 'I = Izin' },
    { col: 7, code: 'TK', text: 'TK = Tanpa Ket.' },
  ];
  legendItems.forEach((item) => {
    const c = wsMatrix.getCell(3, item.col);
    const st = STATUS_STYLE[item.code];
    c.value = item.text;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg } };
    c.font = { bold: true, size: 9, color: { argb: st.fg } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = THIN_BORDER;
  });

  // Row 4: blank spacer
  wsMatrix.getRow(4).height = 8;

  // Row 5: Table Headers
  const matrixHeaderTitles = [
    'No',
    'NIK',
    'Nama Karyawan',
    'Unit / Outlet',
    ...dates30.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`),
    'Hadir',
    'Telat',
    'Cuti',
    'Sakit',
    'Izin',
    'Tanpa Ket.',
    'Lembur (Jam)',
    '% Hadir',
  ];
  const matrixHeaderRow = wsMatrix.getRow(5);
  matrixHeaderTitles.forEach((t, idx) => {
    matrixHeaderRow.getCell(idx + 1).value = t;
  });
  styleHeaderRow(matrixHeaderRow, 'FF0284C7');
  // Highlight summary header columns with darker teal/navy
  for (let c = 4 + dates30.length + 1; c <= matrixCols; c++) {
    matrixHeaderRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  }

  // Data Rows
  empSummaries.forEach((row, idx) => {
    const r = wsMatrix.getRow(6 + idx);
    r.height = 20;
    const zebraBg = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';

    r.getCell(1).value = idx + 1;
    r.getCell(2).value = row.emp.employee_code;
    r.getCell(3).value = row.emp.full_name;
    r.getCell(4).value = row.unitLabel;

    for (let c = 1; c <= 4; c++) {
      const cell = r.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebraBg } };
      cell.font = { name: 'Calibri', size: 10, bold: c === 2 || c === 3, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', horizontal: c === 1 || c === 2 ? 'center' : 'left' };
      cell.border = THIN_BORDER;
    }

    row.dailyCodes.forEach((code, dIdx) => {
      const cell = r.getCell(5 + dIdx);
      const st = STATUS_STYLE[code];
      cell.value = code;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg } };
      cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: st.fg } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = THIN_BORDER;
    });

    const rNum = 6 + idx;
    const firstDayCol = colLetter(5);
    const lastDayCol = colLetter(4 + dates30.length);
    const hadirCol = colLetter(5 + dates30.length);
    const telatCol = colLetter(6 + dates30.length);
    const summaryStart = 5 + dates30.length;
    const summaryVals: { val: ExcelJS.CellValue; bg: string; fg: string; numFmt?: string }[] = [
      { val: { formula: `COUNTIF(${firstDayCol}${rNum}:${lastDayCol}${rNum},"H")`, result: row.hadir }, bg: 'FFECFDF5', fg: 'FF065F46' },
      { val: { formula: `COUNTIF(${firstDayCol}${rNum}:${lastDayCol}${rNum},"T")`, result: row.telat }, bg: 'FFFFFBEB', fg: 'FF92400E' },
      { val: { formula: `COUNTIF(${firstDayCol}${rNum}:${lastDayCol}${rNum},"C")`, result: row.cuti }, bg: 'FFEFF6FF', fg: 'FF1E40AF' },
      { val: { formula: `COUNTIF(${firstDayCol}${rNum}:${lastDayCol}${rNum},"S")`, result: row.sakit }, bg: 'FFF5F3FF', fg: 'FF5B21B6' },
      { val: { formula: `COUNTIF(${firstDayCol}${rNum}:${lastDayCol}${rNum},"I")`, result: row.izin }, bg: 'FFF0FDFA', fg: 'FF115E59' },
      { val: { formula: `COUNTIF(${firstDayCol}${rNum}:${lastDayCol}${rNum},"TK")`, result: row.tanpaKet }, bg: 'FFFEF2F2', fg: 'FF991B1B' },
      { val: row.otHours, bg: 'FFF8FAFC', fg: 'FF334155' },
      {
        val: { formula: `(${hadirCol}${rNum}+${telatCol}${rNum})/${dates30.length}`, result: row.rate / 100 },
        bg: row.rate >= 90 ? 'FFD1FAE5' : row.rate >= 75 ? 'FFFEF3C7' : 'FFFEE2E2',
        fg: row.rate >= 90 ? 'FF065F46' : row.rate >= 75 ? 'FF92400E' : 'FF991B1B',
        numFmt: '0%',
      },
    ];
    summaryVals.forEach((sv, sIdx) => {
      const cell = r.getCell(summaryStart + sIdx);
      cell.value = sv.val;
      if (sv.numFmt) cell.numFmt = sv.numFmt;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: sv.bg } };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: sv.fg } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = THIN_BORDER;
    });
  });

  // Grand Total Row on Matrix (with live formulas)
  const totalRowIdx = 6 + empSummaries.length;
  const lastDataRowIdx = 5 + empSummaries.length;
  const totalRow = wsMatrix.getRow(totalRowIdx);
  totalRow.height = 24;
  wsMatrix.mergeCells(totalRowIdx, 1, totalRowIdx, 4);
  totalRow.getCell(1).value = `GRAND TOTAL (${empSummaries.length} KARYAWAN × 30 HARI)`;
  for (let c = 1; c <= 4; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  }
  for (let dIdx = 0; dIdx < dates30.length; dIdx++) {
    const cell = totalRow.getCell(5 + dIdx);
    const dCol = colLetter(5 + dIdx);
    const presentDay = empSummaries.filter((e) => e.dailyCodes[dIdx] === 'H' || e.dailyCodes[dIdx] === 'T').length;
    cell.value = {
      formula: `COUNTIF(${dCol}6:${dCol}${lastDataRowIdx},"H")+COUNTIF(${dCol}6:${dCol}${lastDataRowIdx},"T")`,
      result: presentDay,
    };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.font = { bold: true, size: 9, color: { argb: 'FF38BDF8' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  }
  const sStart = 5 + dates30.length;
  const grandTotals = [
    empSummaries.reduce((s, r) => s + r.hadir, 0),
    empSummaries.reduce((s, r) => s + r.telat, 0),
    empSummaries.reduce((s, r) => s + r.cuti, 0),
    empSummaries.reduce((s, r) => s + r.sakit, 0),
    empSummaries.reduce((s, r) => s + r.izin, 0),
    empSummaries.reduce((s, r) => s + r.tanpaKet, 0),
    empSummaries.reduce((s, r) => s + r.otHours, 0),
    empSummaries.length ? empSummaries.reduce((s, r) => s + r.rate, 0) / (empSummaries.length * 100) : 0,
  ];
  grandTotals.forEach((val, idx) => {
    const cell = totalRow.getCell(sStart + idx);
    const sCol = colLetter(sStart + idx);
    const isAvgRate = idx === grandTotals.length - 1;
    cell.value = isAvgRate
      ? { formula: `AVERAGE(${sCol}6:${sCol}${lastDataRowIdx})`, result: val }
      : { formula: `SUM(${sCol}6:${sCol}${lastDataRowIdx})`, result: val };
    if (isAvgRate) cell.numFmt = '0%';
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  });

  // Set Matrix Column Widths
  wsMatrix.getColumn(1).width = 5;
  wsMatrix.getColumn(2).width = 11;
  wsMatrix.getColumn(3).width = 24;
  wsMatrix.getColumn(4).width = 26;
  for (let i = 5; i < 5 + dates30.length; i++) wsMatrix.getColumn(i).width = 6;
  for (let i = 5 + dates30.length; i <= matrixCols; i++) wsMatrix.getColumn(i).width = 12;

  // =========================================================================
  // SHEET 2: REKAP PER KARYAWAN (SCORECARD)
  // =========================================================================
  const wsRekap = wb.addWorksheet('Rekap_Per_Karyawan', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  addBannerTitle(
    wsRekap,
    14,
    'INARA GROUP — REKAPITULASI KEHADIRAN & DISIPLIN KARYAWAN (30 HARI)',
    `Total ${empSummaries.length} Karyawan Aktif | Rekap Hadir, Telat, Cuti, Sakit, Izin, Tanpa Keterangan & Lembur`,
    'FF0F766E'
  );
  wsRekap.getRow(3).height = 8;
  const rekapHeaders = [
    'No', 'NIK', 'Nama Karyawan', 'Jabatan', 'Unit / Outlet',
    'Hadir', 'Telat', 'Total Menit Telat', 'Cuti', 'Sakit', 'Izin',
    'Tanpa Keterangan', 'Lembur (Jam)', 'Status Disiplin',
  ];
  const rekapHeaderRow = wsRekap.getRow(4);
  rekapHeaders.forEach((h, i) => (rekapHeaderRow.getCell(i + 1).value = h));
  styleHeaderRow(rekapHeaderRow, 'FF0D9488');

  empSummaries.forEach((row, idx) => {
    const r = wsRekap.getRow(5 + idx);
    r.height = 20;
    const zebra = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
    const statusText = row.tanpaKet >= 3 || row.telat >= 6 ? 'Perlu Pembinaan' : row.telat >= 3 ? 'Perhatikan' : 'Sangat Baik';
    const statusColor =
      statusText === 'Sangat Baik'
        ? { bg: 'FFD1FAE5', fg: 'FF065F46' }
        : statusText === 'Perhatikan'
        ? { bg: 'FFFEF3C7', fg: 'FF92400E' }
        : { bg: 'FFFEE2E2', fg: 'FF991B1B' };

    const vals = [
      idx + 1, row.emp.employee_code, row.emp.full_name, row.emp.position_title, row.unitLabel,
      row.hadir, row.telat, row.totalLateMin, row.cuti, row.sakit, row.izin,
      row.tanpaKet, row.otHours, statusText,
    ];
    vals.forEach((v, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      if (cIdx === 13) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusColor.bg } };
        cell.font = { bold: true, size: 10, color: { argb: statusColor.fg } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
        cell.font = { size: 10, bold: cIdx === 1 || cIdx === 2, color: { argb: 'FF0F172A' } };
        cell.alignment = { vertical: 'middle', horizontal: cIdx >= 5 || cIdx === 0 || cIdx === 1 ? 'center' : 'left' };
      }
    });
  });
  [5, 12, 24, 22, 26, 9, 9, 16, 9, 9, 9, 17, 13, 18].forEach((w, i) => {
    wsRekap.getColumn(i + 1).width = w;
  });

  // =========================================================================
  // SHEET 3: LOG DETAIL ABSENSI
  // =========================================================================
  const wsLog = wb.addWorksheet('Log_Detail_Absensi', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  addBannerTitle(
    wsLog,
    11,
    'INARA GROUP — LOG DETAIL PRESENSI ZERO-TRUST',
    `Menampilkan ${logs.length} rekaman clock-in/out terenkripsi GPS & Biometrik`,
    'FF1E3A8A'
  );
  wsLog.getRow(3).height = 8;
  const logHeaders = [
    'Audit ID', 'Tanggal', 'NIK', 'Nama', 'Unit', 'Tipe',
    'Jam Server', 'Metode', 'Status', 'Terlambat (Menit)', 'Keterangan Anomali',
  ];
  const logHeaderRow = wsLog.getRow(4);
  logHeaders.forEach((h, i) => (logHeaderRow.getCell(i + 1).value = h));
  styleHeaderRow(logHeaderRow, 'FF1D4ED8');

  logs.forEach((l, idx) => {
    const r = wsLog.getRow(5 + idx);
    r.height = 19;
    const zebra = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
    const statusLabel = l.is_flagged_anomaly ? 'ANOMALI' : l.is_late ? 'TELAT' : 'TEPAT WAKTU';
    const statusBg = l.is_flagged_anomaly ? 'FFFEE2E2' : l.is_late ? 'FFFEF3C7' : 'FFD1FAE5';
    const statusFg = l.is_flagged_anomaly ? 'FF991B1B' : l.is_late ? 'FF92400E' : 'FF065F46';

    const vals = [
      l.audit_id,
      l.local_date,
      l.employee_code,
      l.employee_name,
      l.outlet_name,
      l.attendance_type,
      new Date(l.server_timestamp).toLocaleTimeString('id-ID', { hour12: false }),
      l.verification_method,
      statusLabel,
      l.late_minutes,
      l.anomaly_reason || '-',
    ];
    vals.forEach((v, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      if (cIdx === 8) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusBg } };
        cell.font = { bold: true, size: 9, color: { argb: statusFg } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
        cell.font = { size: 9, color: { argb: 'FF0F172A' } };
        cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 || cIdx === 5 || cIdx === 6 || cIdx === 9 ? 'center' : 'left' };
      }
    });
  });
  [22, 12, 11, 22, 24, 11, 12, 16, 14, 16, 36].forEach((w, i) => {
    wsLog.getColumn(i + 1).width = w;
  });

  // =========================================================================
  // SHEET 4: LEMBUR APPROVED
  // =========================================================================
  const wsOt = wb.addWorksheet('Lembur_Approved', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  const approvedOt = overtimes.filter((o) => o.status === 'APPROVED');
  addBannerTitle(
    wsOt,
    8,
    'INARA GROUP — REKAP LEMBUR DISETUJUI (PAYROLL READY)',
    `Total ${approvedOt.length} pengajuan lembur disetujui`,
    'FF92400E'
  );
  wsOt.getRow(3).height = 8;
  const otHeaders = ['NIK', 'Nama', 'Unit', 'Tanggal', 'Mulai', 'Selesai', 'Durasi (Jam)', 'Alasan'];
  const otHeaderRow = wsOt.getRow(4);
  otHeaders.forEach((h, i) => (otHeaderRow.getCell(i + 1).value = h));
  styleHeaderRow(otHeaderRow, 'FFD97706');

  approvedOt.forEach((o, idx) => {
    const r = wsOt.getRow(5 + idx);
    r.height = 19;
    const zebra = idx % 2 === 0 ? 'FFFFFFFF' : 'FFFFFBEB';
    [o.employee_code, o.employee_name, o.outlet_name, o.overtime_date, o.start_time, o.end_time, o.duration_hours, o.reason].forEach((v, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
      cell.font = { size: 10, bold: cIdx === 6, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', horizontal: cIdx >= 3 && cIdx <= 6 ? 'center' : 'left' };
      cell.border = THIN_BORDER;
    });
  });
  [12, 22, 24, 13, 10, 10, 13, 34].forEach((w, i) => {
    wsOt.getColumn(i + 1).width = w;
  });

  // =========================================================================
  // SHEET 5: CUTI, SAKIT & IZIN
  // =========================================================================
  const wsLv = wb.addWorksheet('Cuti_Izin_Sakit', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  addBannerTitle(
    wsLv,
    8,
    'INARA GROUP — REKAP CUTI, SAKIT & IZIN KARYAWAN',
    `Total ${leaves.length} data ketidakhadiran berizin`,
    'FF4C1D95'
  );
  wsLv.getRow(3).height = 8;
  const lvHeaders = ['Kode Disposisi', 'NIK', 'Nama', 'Jenis', 'Mulai', 'Selesai', 'Hari Kerja', 'Status'];
  const lvHeaderRow = wsLv.getRow(4);
  lvHeaders.forEach((h, i) => (lvHeaderRow.getCell(i + 1).value = h));
  styleHeaderRow(lvHeaderRow, 'FF6D28D9');

  leaves.forEach((lv, idx) => {
    const r = wsLv.getRow(5 + idx);
    r.height = 19;
    const zebra = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF5F3FF';
    const typeStyle =
      lv.leave_type === 'CUTI_TAHUNAN'
        ? STATUS_STYLE.C
        : lv.leave_type === 'SAKIT'
        ? STATUS_STYLE.S
        : STATUS_STYLE.I;
    const stBg = lv.status === 'APPROVED' ? 'FFD1FAE5' : lv.status.startsWith('PENDING') ? 'FFFEF3C7' : 'FFFEE2E2';
    const stFg = lv.status === 'APPROVED' ? 'FF065F46' : lv.status.startsWith('PENDING') ? 'FF92400E' : 'FF991B1B';

    [lv.disposition_code, lv.employee_code, lv.employee_name, lv.leave_type, lv.start_date, lv.end_date, lv.working_days, lv.status].forEach(
      (v, cIdx) => {
        const cell = r.getCell(cIdx + 1);
        cell.value = v;
        cell.border = THIN_BORDER;
        if (cIdx === 3) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: typeStyle.bg } };
          cell.font = { bold: true, size: 9, color: { argb: typeStyle.fg } };
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        } else if (cIdx === 7) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: stBg } };
          cell.font = { bold: true, size: 9, color: { argb: stFg } };
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        } else {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
          cell.font = { size: 9, color: { argb: 'FF0F172A' } };
          cell.alignment = { vertical: 'middle', horizontal: cIdx >= 4 && cIdx <= 6 ? 'center' : 'left' };
        }
      }
    );
  });
  [24, 12, 22, 16, 13, 13, 12, 18].forEach((w, i) => {
    wsLv.getColumn(i + 1).width = w;
  });

  // =========================================================================
  // SHEET 6: SIMULASI GAJI & DAMPAK KEHADIRAN (LIVE FORMULAS)
  // =========================================================================
  const wsPay = wb.addWorksheet('Simulasi_Gaji_Payroll', {
    views: [{ state: 'frozen', xSplit: 3, ySplit: 4 }],
  });
  addBannerTitle(
    wsPay,
    19,
    `INARA GROUP — SIMULASI GAJI & DAMPAK ABSENSI (${scopeLabel.toUpperCase()}) [LIVE RUMUS]`,
    `Edit kolom Gaji Pokok, Tunj. Tetap, Tarif Makan/Hari, Menit Telat, atau ubah status di Matriks_30_Hari — seluruh komponen gaji & Take Home Pay otomatis terhitung ulang!`,
    'FF064E3B'
  );
  wsPay.getRow(3).height = 8;
  const payHeaders = [
    'No', 'NIK', 'Nama Karyawan', 'Unit / Outlet',
    'Gaji Pokok', 'Tunj. Tetap', 'Hari Masuk', 'Tarif Makan/Hr', 'Makan & Transport',
    'Lembur (Jam)', 'Upah Lembur', 'Menit Telat', 'Pot. Telat',
    'Alpa (Hari)', 'Pot. Alpa', 'Gross Income', 'PPh 21 (TER)', 'BPJS (Kes+TK)', 'Take Home Pay',
  ];
  const payHeaderRow = wsPay.getRow(4);
  payHeaders.forEach((h, i) => (payHeaderRow.getCell(i + 1).value = h));
  styleHeaderRow(payHeaderRow, 'FF047857');

  const mHadirCol = colLetter(5 + dates30.length);
  const mTelatCol = colLetter(6 + dates30.length);
  const mAlpaCol = colLetter(10 + dates30.length);
  const mOtCol = colLetter(11 + dates30.length);

  let sumGapok = 0;
  let sumTunj = 0;
  let sumDays = 0;
  let sumMakan = 0;
  let sumOtHours = 0;
  let sumLembur = 0;
  let sumLateMin = 0;
  let sumPotTelat = 0;
  let sumAlpa = 0;
  let sumPotAlpa = 0;
  let sumGross = 0;
  let sumPph = 0;
  let sumBpjs = 0;
  let sumThp = 0;

  empSummaries.forEach((row, idx) => {
    const rNum = 5 + idx;
    const mRow = 6 + idx;
    const presentDays = row.hadir + row.telat;
    const dailyMeal = row.emp.meal_transport_daily ?? 50000;
    const slip = computeEmployeePayroll(
      row.emp,
      presentDays,
      overtimes,
      [],
      [],
      0,
      { totalLateMinutes: row.totalLateMin, alphaDays: row.tanpaKet }
    );
    const bpjsEmp = slip.bpjsKesEmployee + slip.bpjsTkEmployee;
    sumGapok += slip.baseSalary;
    sumTunj += slip.fixedAllowance;
    sumDays += presentDays;
    sumMakan += slip.mealTransportPay;
    sumOtHours += row.otHours;
    sumLembur += slip.overtimePay;
    sumLateMin += row.totalLateMin;
    sumPotTelat += slip.lateDeduction;
    sumAlpa += row.tanpaKet;
    sumPotAlpa += slip.alphaDeduction;
    sumGross += slip.grossIncome;
    sumPph += slip.pph21Tax;
    sumBpjs += bpjsEmp;
    sumThp += slip.netTakeHomePay;

    const r = wsPay.getRow(rNum);
    r.height = 20;
    const zebra = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF0FDF4';

    const vals: ExcelJS.CellValue[] = [
      idx + 1,
      row.emp.employee_code,
      row.emp.full_name,
      row.unitLabel,
      slip.baseSalary,
      slip.fixedAllowance,
      { formula: `Matriks_30_Hari!${mHadirCol}${mRow}+Matriks_30_Hari!${mTelatCol}${mRow}`, result: presentDays },
      dailyMeal,
      { formula: `G${rNum}*H${rNum}`, result: slip.mealTransportPay },
      { formula: `Matriks_30_Hari!${mOtCol}${mRow}`, result: row.otHours },
      {
        formula: `ROUND(IF(J${rNum}>0,MIN(1,J${rNum})*1.5+MAX(0,J${rNum}-1)*2,0)*((E${rNum}+F${rNum})/173),0)`,
        result: slip.overtimePay,
      },
      row.totalLateMin,
      { formula: `L${rNum}*1000`, result: slip.lateDeduction },
      { formula: `Matriks_30_Hari!${mAlpaCol}${mRow}`, result: row.tanpaKet },
      { formula: `ROUND(((E${rNum}+F${rNum})/26)*N${rNum},0)`, result: slip.alphaDeduction },
      { formula: `MAX(0,E${rNum}+F${rNum}+I${rNum}+K${rNum}-M${rNum}-O${rNum})`, result: slip.grossIncome },
      {
        formula: `ROUND(P${rNum}*IF(P${rNum}<=5400000,0,IF(P${rNum}<=6500000,0.01,IF(P${rNum}<=8500000,0.0175,IF(P${rNum}<=12000000,0.035,IF(P${rNum}<=20000000,0.06,0.09))))),0)`,
        result: slip.pph21Tax,
      },
      {
        formula: `ROUND(MIN(E${rNum}+F${rNum},12000000)*0.03+MIN(E${rNum}+F${rNum},10042300)*0.01,0)`,
        result: bpjsEmp,
      },
      { formula: `MAX(0,P${rNum}-Q${rNum}-R${rNum})`, result: slip.netTakeHomePay },
    ];

    vals.forEach((v, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      const isCurrency = [4, 5, 7, 8, 10, 12, 14, 15, 16, 17, 18].includes(cIdx);
      if (isCurrency) cell.numFmt = '"Rp"#,##0';

      if (cIdx === 12 && slip.lateDeduction > 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
        cell.font = { bold: true, size: 10, color: { argb: 'FF92400E' } };
      } else if (cIdx === 14 && slip.alphaDeduction > 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        cell.font = { bold: true, size: 10, color: { argb: 'FF991B1B' } };
      } else if (cIdx === 18) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
        cell.font = { bold: true, size: 10, color: { argb: 'FF065F46' } };
      } else {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
        cell.font = { size: 10, bold: cIdx === 1 || cIdx === 2, color: { argb: 'FF0F172A' } };
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal: isCurrency ? 'right' : [0, 1, 6, 9, 11, 13].includes(cIdx) ? 'center' : 'left',
      };
    });
  });

  // Grand Total Payroll Row (live SUM formulas)
  const payTotalIdx = 5 + empSummaries.length;
  const lastPayRow = 4 + empSummaries.length;
  const payTotalRow = wsPay.getRow(payTotalIdx);
  payTotalRow.height = 24;
  wsPay.mergeCells(payTotalIdx, 1, payTotalIdx, 4);
  payTotalRow.getCell(1).value = `TOTAL PAYROLL (${empSummaries.length} KARYAWAN)`;
  const payTotalCols: Record<number, { result: number; currency: boolean }> = {
    5: { result: sumGapok, currency: true },
    6: { result: sumTunj, currency: true },
    7: { result: sumDays, currency: false },
    9: { result: sumMakan, currency: true },
    10: { result: sumOtHours, currency: false },
    11: { result: sumLembur, currency: true },
    12: { result: sumLateMin, currency: false },
    13: { result: sumPotTelat, currency: true },
    14: { result: sumAlpa, currency: false },
    15: { result: sumPotAlpa, currency: true },
    16: { result: sumGross, currency: true },
    17: { result: sumPph, currency: true },
    18: { result: sumBpjs, currency: true },
    19: { result: sumThp, currency: true },
  };
  for (let c = 1; c <= 19; c++) {
    const cell = payTotalRow.getCell(c);
    const meta = payTotalCols[c];
    if (meta) {
      const cLet = colLetter(c);
      cell.value = { formula: `SUM(${cLet}5:${cLet}${lastPayRow})`, result: meta.result };
      if (meta.currency) cell.numFmt = '"Rp"#,##0';
    }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.font = { bold: true, size: 10, color: { argb: c === 19 ? 'FF34D399' : 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: meta?.currency ? 'right' : 'center' };
    cell.border = THIN_BORDER;
  }
  [5, 11, 22, 24, 15, 14, 10, 14, 17, 12, 15, 11, 14, 10, 14, 16, 14, 15, 18].forEach((w, i) => {
    wsPay.getColumn(i + 1).width = w;
  });

  // Trigger browser download
  const safeScope = scopeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Hikami_People_${safeScope}_30Hari_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportAttendancePdf(logs: AttendanceLog[]) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, 297, 24, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFontSize(15);
  doc.text('HIKAMI PEOPLE — LAPORAN KEHADIRAN & AUDIT ZERO-TRUST', 14, 15);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  let y = 34;
  doc.setFont('helvetica', 'bold');
  doc.text('Audit ID', 14, y);
  doc.text('NIK', 54, y);
  doc.text('Nama', 76, y);
  doc.text('Unit', 118, y);
  doc.text('Tipe', 166, y);
  doc.text('Metode', 192, y);
  doc.text('Terlambat', 232, y);
  doc.text('Status', 258, y);
  y += 6;
  doc.setFont('helvetica', 'normal');

  logs.slice(0, 25).forEach((l) => {
    doc.text(l.audit_id, 14, y);
    doc.text(l.employee_code || '-', 54, y);
    doc.text((l.employee_name || '-').slice(0, 20), 76, y);
    doc.text((l.outlet_name || '-').slice(0, 22), 118, y);
    doc.text(l.attendance_type, 166, y);
    doc.text(l.verification_method, 192, y);
    doc.text(l.is_late ? `${l.late_minutes} mnt` : 'Tepat', 232, y);
    doc.text(l.is_flagged_anomaly ? 'ANOMALI' : 'VALID', 258, y);
    y += 7;
  });

  doc.save(`Hikami_People_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function downloadApplicantCvPdf(ap: JobApplicant, aiScore?: number, aiInsight?: string) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const cv = ap.cv_profile;

  // Header Banner
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(52, 211, 153);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('HIKAMI PEOPLE — CURRICULUM VITAE & LEMBAR INTERVIEW', 14, 13);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(ap.full_name, 14, 23);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Melamar: ${ap.position_applied}  |  Kode: ${ap.tracking_code || ap.id}  |  Tahap: ${ap.stage}`,
    14,
    30
  );

  // Contact & Key Metrics Box
  let y = 45;
  doc.setFillColor(240, 253, 250);
  doc.roundedRect(14, y, 182, 24, 3, 3, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Email: ${ap.email}`, 18, y + 7);
  doc.text(`No. HP/WA: ${ap.phone}`, 108, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(`Usia: ${ap.age ?? '-'} tahun   |   Pengalaman: ${ap.experience_years ?? 0} tahun   |   Jarak ke Outlet: ${ap.distance_km ?? '-'} km`, 18, y + 13.5);
  doc.text(`Domisili: ${cv?.address || '-'}   |   Konsistensi Kerja: ${ap.work_consistency_score ?? 85}%`, 18, y + 20);
  y += 32;

  // Ringkasan Profil
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(2, 132, 199);
  doc.text('RINGKASAN PROFIL', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  const summaryLines = doc.splitTextToSize(cv?.summary || ap.cover_letter || '-', 180);
  doc.text(summaryLines, 14, y);
  y += summaryLines.length * 4.8 + 4;

  if (aiScore !== undefined) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(5, 150, 105);
    doc.text(`AI Screening Score: ${aiScore}/100${aiInsight ? ` — ${aiInsight}` : ''}`, 14, y);
    y += 7;
  }

  // Pengalaman Kerja
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(2, 132, 199);
  doc.text('RIWAYAT PENGALAMAN KERJA', 14, y);
  y += 6;
  const history = cv?.work_history || [];
  if (history.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text('- Belum ada riwayat kerja terlampir.', 14, y);
    y += 6;
  } else {
    history.forEach((w) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(`${w.role} — ${w.company}`, 14, y);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(w.period, 196, y, { align: 'right' });
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(51, 65, 85);
      const hl = doc.splitTextToSize(w.highlights, 178);
      doc.text(hl, 16, y);
      y += hl.length * 4.5 + 3;
    });
  }

  y += 2;
  // Pendidikan & Keahlian
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(2, 132, 199);
  doc.text('PENDIDIKAN, SERTIFIKASI & KEAHLIAN', 14, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Pendidikan: ${cv?.education || '-'}`, 14, y);
  y += 5;
  if (cv?.certifications && cv.certifications.length > 0) {
    doc.text(`Sertifikasi: ${cv.certifications.join(', ')}`, 14, y);
    y += 5;
  }
  if (ap.skills && ap.skills.length > 0) {
    doc.text(`Keahlian: ${ap.skills.join(' • ')}`, 14, y);
    y += 7;
  }

  // Kotak Penilaian Interviewer (Untuk Manajer / HR saat cetak)
  y = Math.max(y + 4, 215);
  if (y > 240) y = 240;
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 42, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('LEMBAR PENILAIAN INTERVIEWER (HR / OUTLET MANAGER)', 18, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Jadwal: ${ap.interview_schedule || '-'}    |    Pewawancara: ${ap.interviewer_name || '................................'}`, 18, y + 13);
  doc.text('Catatan Interview:', 18, y + 19);
  doc.line(18, y + 25, 192, y + 25);
  doc.line(18, y + 31, 192, y + 31);
  doc.text('Keputusan:   [  ] Lanjut Tahap Berikutnya     [  ] Cadangan     [  ] Tolak     Tanda Tangan: ....................', 18, y + 38);

  doc.save(`CV_${ap.full_name.replace(/\s+/g, '_')}_${ap.tracking_code || ap.id}.pdf`);
}
