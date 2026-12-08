-- =========================================================================
-- HIKAMI ATTEND: MASTER DATABASE SCHEMA (SUPABASE POSTGRESQL + RLS)
-- Zero-Trust Multi-Tenant HRIS & Attendance System
-- =========================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. COMPANIES (Multi-Tenant Workspace & Security Policies)
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  invite_code VARCHAR(20) UNIQUE,
  subscription_plan VARCHAR(30) NOT NULL DEFAULT 'TRIAL',
  max_employees INT NOT NULL DEFAULT 50,
  approval_status VARCHAR(20) NOT NULL DEFAULT 'PENDING_APPROVAL'
    CHECK (approval_status IN ('PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'REJECTED')),
  strict_device_binding BOOLEAN NOT NULL DEFAULT TRUE,
  require_liveness_check BOOLEAN NOT NULL DEFAULT TRUE,
  photo_storage_policy VARCHAR(30) NOT NULL DEFAULT 'ANOMALY_ONLY'
    CHECK (photo_storage_policy IN ('STORE_ALL_RETENTION', 'ANOMALY_ONLY', 'VERIFY_AND_DISCARD')),
  photo_retention_days INT NOT NULL DEFAULT 45,
  approved_by_platform_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. OUTLETS (Unit / Cabang Dinamis + Join Code + Soft Delete)
CREATE TABLE IF NOT EXISTS outlets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  code VARCHAR(30) NOT NULL,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(50) DEFAULT 'Outlet F&B',
  address TEXT,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  allowed_radius_meters INT NOT NULL DEFAULT 50,
  timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Jakarta',
  join_code VARCHAR(16) UNIQUE NOT NULL,
  join_code_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  deleted_by UUID,
  deletion_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

CREATE INDEX IF NOT EXISTS idx_outlets_join_code ON outlets(join_code)
  WHERE is_active = TRUE AND join_code_active = TRUE;

-- 3. OUTLET_WIFI_BSSIDS (Multi-Router Indoor Validation)
CREATE TABLE IF NOT EXISTS outlet_wifi_bssids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  ssid_name VARCHAR(100) NOT NULL,
  bssid_mac VARCHAR(17) NOT NULL,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. SHIFTS (Template Jadwal Reguler & 24/7 Lintas Hari)
CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE SET NULL,
  name VARCHAR(80) NOT NULL,
  code VARCHAR(20) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_overnight BOOLEAN NOT NULL DEFAULT FALSE,
  grace_period_minutes INT NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. EMPLOYEES / PROFILES (4-Tier Roles + Device Binding + UU PDP + Biometric)
CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE SET NULL,
  employee_code VARCHAR(40) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150),
  phone VARCHAR(30),
  role VARCHAR(30) NOT NULL DEFAULT 'EMPLOYEE'
    CHECK (role IN ('PLATFORM_OWNER', 'HR_ADMIN', 'OUTLET_MANAGER', 'EMPLOYEE')),
  position_title VARCHAR(100) DEFAULT 'Staff',
  account_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (account_status IN ('PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED')),
  bound_device_id VARCHAR(120),
  device_bound_at TIMESTAMPTZ,
  pdp_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  pdp_consent_at TIMESTAMPTZ,
  face_enrolled BOOLEAN NOT NULL DEFAULT FALSE,
  face_embedding_hash TEXT,
  annual_leave_quota INT NOT NULL DEFAULT 12,
  annual_leave_used INT NOT NULL DEFAULT 0,
  pin_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, employee_code)
);

-- 6. SHIFT_ASSIGNMENTS (Jadwal Shift Mingguan per Karyawan)
CREATE TABLE IF NOT EXISTS shift_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  shift_id UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  assigned_by UUID REFERENCES employees(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(employee_id, work_date)
);

-- 7. ATTENDANCE_LOGS (Presensi Zero-Trust + Watermark + Impossible Travel + Offline Sync)
CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_id VARCHAR(40) UNIQUE NOT NULL,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  shift_id UUID REFERENCES shifts(id) ON DELETE SET NULL,
  attendance_type VARCHAR(20) NOT NULL CHECK (attendance_type IN ('CLOCK_IN', 'CLOCK_OUT')),
  server_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  local_date DATE NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  accuracy_meters FLOAT,
  distance_meters FLOAT,
  detected_bssid VARCHAR(17),
  verification_method VARCHAR(30) NOT NULL DEFAULT 'GPS_HAVERSINE',
  liveness_score FLOAT DEFAULT 0.95,
  face_match_score FLOAT DEFAULT 0.94,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  late_minutes INT NOT NULL DEFAULT 0,
  is_offline_sync BOOLEAN NOT NULL DEFAULT FALSE,
  offline_captured_at TIMESTAMPTZ,
  is_flagged_anomaly BOOLEAN NOT NULL DEFAULT FALSE,
  anomaly_reason TEXT,
  device_id VARCHAR(120),
  request_nonce VARCHAR(80) UNIQUE NOT NULL,
  selfie_storage_path TEXT,
  photo_expires_at TIMESTAMPTZ,
  photo_purged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_company_date ON attendance_logs(company_id, local_date DESC);

-- 8. LEAVE_REQUESTS (Cuti, Izin, Sakit, Izin Mendesak + 2-Tier Approval + Disposisi QR)
CREATE TABLE IF NOT EXISTS leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type VARCHAR(30) NOT NULL
    CHECK (leave_type IN ('CUTI_TAHUNAN', 'IZIN', 'SAKIT', 'IZIN_MENDESAK')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  working_days INT NOT NULL DEFAULT 1,
  reason TEXT NOT NULL,
  attachment_path TEXT,
  handover_pic_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_MANAGER'
    CHECK (status IN ('PENDING_MANAGER', 'PENDING_HR', 'APPROVED', 'REJECTED')),
  manager_approved_by UUID REFERENCES employees(id),
  manager_approved_at TIMESTAMPTZ,
  manager_notes TEXT,
  hr_approved_by UUID REFERENCES employees(id),
  hr_approved_at TIMESTAMPTZ,
  hr_notes TEXT,
  disposition_code VARCHAR(50) UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. OVERTIME_REQUESTS (Izin Lembur + Akumulasi Payroll + 2-Tier Approval)
CREATE TABLE IF NOT EXISTS overtime_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  overtime_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_hours DECIMAL(5, 2) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_MANAGER'
    CHECK (status IN ('PENDING_MANAGER', 'PENDING_HR', 'APPROVED', 'REJECTED')),
  manager_approved_by UUID REFERENCES employees(id),
  manager_approved_at TIMESTAMPTZ,
  hr_approved_by UUID REFERENCES employees(id),
  hr_approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. SECURITY_AUDIT_LOGS & DEVICE_RESET_REQUESTS
CREATE TABLE IF NOT EXISTS device_reset_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  old_device_id VARCHAR(120),
  new_device_info TEXT,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by UUID REFERENCES employees(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS security_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  event_type VARCHAR(60) NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'INFO'
    CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
  description TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =========================================================================
-- ROW LEVEL SECURITY (RLS) MULTI-TENANT ISOLATION
-- =========================================================================
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE outlet_wifi_bssids ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE shift_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE overtime_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_reset_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user's company_id from JWT / employees
CREATE OR REPLACE FUNCTION get_my_company_id()
RETURNS UUID AS $$
  SELECT company_id FROM employees WHERE auth_user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Tenant Isolation Policies
CREATE POLICY tenant_isolation_outlets ON outlets
  USING (company_id = get_my_company_id());

CREATE POLICY tenant_isolation_employees ON employees
  USING (company_id = get_my_company_id() OR auth_user_id = auth.uid());

CREATE POLICY tenant_isolation_attendance ON attendance_logs
  USING (company_id = get_my_company_id());

CREATE POLICY tenant_isolation_leaves ON leave_requests
  USING (company_id = get_my_company_id());

CREATE POLICY tenant_isolation_overtime ON overtime_requests
  USING (company_id = get_my_company_id());

CREATE POLICY tenant_isolation_audit ON security_audit_logs
  USING (company_id = get_my_company_id());

-- Private Storage Buckets (Run in Supabase SQL Editor)
INSERT INTO storage.buckets (id, name, public)
VALUES ('attendance-photos', 'attendance-photos', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('leave-attachments', 'leave-attachments', false)
ON CONFLICT (id) DO NOTHING;
