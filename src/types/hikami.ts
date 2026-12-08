export type UserRole = 'PLATFORM_OWNER' | 'HR_ADMIN' | 'OUTLET_MANAGER' | 'EMPLOYEE';
export type PhotoStoragePolicy = 'STORE_ALL_RETENTION' | 'ANOMALY_ONLY' | 'VERIFY_AND_DISCARD';
export type LeaveType = 'CUTI_TAHUNAN' | 'IZIN' | 'SAKIT' | 'IZIN_MENDESAK';
export type ApprovalStatus = 'PENDING_MANAGER' | 'PENDING_HR' | 'APPROVED' | 'REJECTED';
export type TimezoneId = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface Company {
  id: string;
  name: string;
  slug: string;
  invite_code: string | null;
  subscription_plan: 'TRIAL' | 'STARTER' | 'BUSINESS' | 'ENTERPRISE';
  max_employees: number;
  approval_status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
  strict_device_binding: boolean;
  require_liveness_check: boolean;
  photo_storage_policy: PhotoStoragePolicy;
  photo_retention_days: number;
  approved_by_platform_at: string | null;
  created_at: string;
}

export interface OutletWifiBssid {
  id: string;
  outlet_id: string;
  ssid_name: string;
  bssid_mac: string;
  notes?: string;
  is_active: boolean;
}

export interface Outlet {
  id: string;
  company_id: string;
  code: string;
  name: string;
  category: 'Head Office' | 'Outlet F&B' | 'Produksi' | 'Kitchen' | 'Gudang' | 'Frozen' | 'Pastry';
  address: string;
  latitude: number;
  longitude: number;
  allowed_radius_meters: number;
  timezone: TimezoneId;
  join_code: string;
  join_code_active: boolean;
  is_active: boolean;
  deleted_at: string | null;
  deletion_reason?: string | null;
  wifi_bssids: OutletWifiBssid[];
}

export interface Shift {
  id: string;
  company_id: string;
  outlet_id?: string | null;
  name: string;
  code: string;
  start_time: string;
  end_time: string;
  is_overnight: boolean;
  grace_period_minutes: number;
}

export interface Employee {
  id: string;
  company_id: string;
  outlet_id: string;
  employee_code: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  position_title: string;
  account_status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
  bound_device_id: string | null;
  pdp_consent_accepted: boolean;
  face_enrolled: boolean;
  avatar_url?: string | null;
  roaming_allowed?: boolean;
  address?: string;
  npwp?: string;
  bank_name?: string;
  bank_account?: string;
  ptkp_status?: 'TK/0' | 'K/0' | 'K/1' | 'K/2' | 'K/3';
  contract_type?: 'PKWT' | 'PKWTT';
  contract_end_date?: string | null;
  birth_date?: string;
  join_date?: string;
  base_salary?: number;
  allowance_fixed?: number;
  meal_transport_daily?: number;
  annual_leave_quota: number;
  annual_leave_used: number;
  pin_hash?: string;
  is_active: boolean;
}

export interface AttendanceLog {
  id: string;
  audit_id: string;
  company_id: string;
  outlet_id: string;
  outlet_name?: string;
  employee_id: string;
  employee_name?: string;
  employee_code?: string;
  attendance_type: 'CLOCK_IN' | 'CLOCK_OUT';
  server_timestamp: string;
  local_date: string;
  latitude: number;
  longitude: number;
  accuracy_meters: number;
  distance_meters: number;
  detected_bssid: string | null;
  verification_method: 'GPS_HAVERSINE' | 'WIFI_BSSID' | 'GPS_AND_WIFI' | 'OFFLINE_SYNC';
  liveness_score: number;
  face_match_score: number;
  is_late: boolean;
  late_minutes: number;
  is_offline_sync: boolean;
  is_flagged_anomaly: boolean;
  anomaly_reason: string | null;
  device_id: string;
  request_nonce: string;
  selfie_storage_path: string | null;
  watermarked_preview_data_url?: string | null;
  photo_expires_at: string | null;
}

export interface LeaveRequest {
  id: string;
  company_id: string;
  outlet_id: string;
  outlet_name?: string;
  employee_id: string;
  employee_name?: string;
  employee_code?: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  working_days: number;
  reason: string;
  attachment_name?: string | null;
  attachment_url?: string | null;
  handover_pic_id?: string | null;
  handover_pic_name?: string | null;
  status: ApprovalStatus;
  manager_approved_at?: string | null;
  manager_notes?: string | null;
  hr_approved_at?: string | null;
  hr_notes?: string | null;
  disposition_code: string;
  created_at: string;
}

export interface OvertimeRequest {
  id: string;
  company_id: string;
  outlet_id: string;
  outlet_name?: string;
  employee_id: string;
  employee_name?: string;
  employee_code?: string;
  overtime_date: string;
  start_time: string;
  end_time: string;
  duration_hours: number;
  reason: string;
  status: ApprovalStatus;
  manager_approved_at?: string | null;
  hr_approved_at?: string | null;
  created_at: string;
}

export interface ShiftSwapRequest {
  id: string;
  company_id: string;
  outlet_id: string;
  requester_id: string;
  requester_name: string;
  target_employee_id: string;
  target_employee_name: string;
  swap_date: string;
  from_shift: string;
  to_shift: string;
  reason: string;
  status: 'PENDING_MANAGER' | 'APPROVED' | 'REJECTED';
  created_at: string;
}

export interface DeviceResetRequest {
  id: string;
  company_id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  old_device_id: string | null;
  new_device_info: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
}

export interface ProfileChangeRequest {
  id: string;
  company_id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  requested_full_name?: string;
  requested_email?: string;
  requested_phone?: string;
  requested_position_title?: string;
  requested_face_photo_url?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
}

export interface SecurityAuditLog {
  id: string;
  company_id: string;
  actor_name: string;
  event_type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  description: string;
  created_at: string;
}

export interface TimesheetEntry {
  id: string;
  employee_id: string;
  employee_name: string;
  project_name: string;
  client_name: string;
  work_date: string;
  hours: number;
  notes: string;
}

export interface ReimbursementRequest {
  id: string;
  company_id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  category: 'BENSIN' | 'TOL_PARKIR' | 'OPERASIONAL' | 'MEDIS';
  amount: number;
  description: string;
  receipt_name?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
}

export interface CashAdvanceRequest {
  id: string;
  company_id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  amount: number;
  installment_months: number;
  monthly_deduction: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
}

export interface EarnedWageWithdrawal {
  id: string;
  employee_id: string;
  employee_name: string;
  amount: number;
  fee: number;
  created_at: string;
}

export interface CompanyAsset {
  id: string;
  company_id: string;
  asset_code: string;
  asset_name: string;
  category: 'LAPTOP' | 'HP_OPS' | 'KENDARAAN' | 'SERAGAM';
  assigned_to_id: string | null;
  assigned_to_name: string | null;
  status: 'ASSIGNED' | 'RETURNED' | 'AVAILABLE';
}

export interface OnboardingChecklistItem {
  id: string;
  employee_name: string;
  type: 'ONBOARDING' | 'OFFBOARDING';
  task_title: string;
  completed: boolean;
}

export interface PerformanceReview {
  id: string;
  employee_id: string;
  employee_name: string;
  period: string;
  kpi_score: number;
  okr_progress: number;
  peer_360_score: number;
  calibration_grade: 'A' | 'B' | 'C';
}

export type ApplicantStage =
  | 'APPLIED'
  | 'SCREENING'
  | 'INTERVIEW_HR'
  | 'INTERVIEW_USER'
  | 'TEST'
  | 'OFFERING'
  | 'HIRED'
  | 'REJECTED';

export interface JobPosting {
  id: string;
  company_id: string;
  slug: string;
  title: string;
  department: string;
  outlet_id: string;
  outlet_name: string;
  employment_type: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
  work_mode: 'ONSITE' | 'HYBRID' | 'REMOTE';
  jobdesk: string;
  requirements: string;
  salary_min?: number | null;
  salary_max?: number | null;
  show_salary: boolean;
  status: 'OPEN' | 'CLOSED';
  created_at: string;
}

export interface JobApplicant {
  id: string;
  tracking_code?: string;
  job_id?: string;
  full_name: string;
  position_applied: string;
  target_outlet_id: string;
  email: string;
  phone: string;
  stage: ApplicantStage;
  cv_filename?: string;
  portfolio_url?: string;
  cover_letter?: string;
  hr_notes?: string;
  interview_schedule?: string;
  interview_date?: string;
  interview_time?: string;
  interviewer_name?: string;
  applied_at?: string;
  age?: number;
  experience_years?: number;
  distance_km?: number;
  work_consistency_score?: number;
  last_tenure_months?: number;
  skills?: string[];
  cv_profile?: {
    summary: string;
    education: string;
    address: string;
    work_history: { company: string; role: string; period: string; highlights: string }[];
    certifications?: string[];
  };
}

export interface CompanyAnnouncement {
  id: string;
  title: string;
  content: string;
  author: string;
  created_at: string;
  read_by_ids: string[];
  poll_question?: string;
  poll_options?: Array<{ label: string; votes: number }>;
}
