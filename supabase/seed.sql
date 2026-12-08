-- =========================================================================
-- SEED DATA: INARA GROUP (14 UNIT + HR ADMIN USNA + 5 KARYAWAN PER UNIT = 70)
-- =========================================================================

INSERT INTO companies (id, name, slug, invite_code, subscription_plan, max_employees, approval_status, photo_storage_policy)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Inara Group',
  'inara-group',
  'INARA-2026',
  'ENTERPRISE',
  500,
  'ACTIVE',
  'STORE_ALL_RETENTION'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO outlets (company_id, code, name, category, latitude, longitude, allowed_radius_meters, timezone, join_code)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'HQ-HO', 'Head Office Inara Group', 'Head Office', -6.20880, 106.84560, 60, 'Asia/Jakarta', 'HQHO-8821'),
  ('11111111-1111-1111-1111-111111111111', 'PRD-HO', 'Produksi HO', 'Produksi', -6.20885, 106.84565, 50, 'Asia/Jakarta', 'PRDHO-2104'),
  ('11111111-1111-1111-1111-111111111111', 'KIT-HO', 'Central Kitchen HO', 'Kitchen', -6.20890, 106.84570, 50, 'Asia/Jakarta', 'KITHO-4490'),
  ('11111111-1111-1111-1111-111111111111', 'GDG-HO', 'Gudang HO', 'Gudang', -6.20895, 106.84575, 60, 'Asia/Jakarta', 'GDGHO-5102'),
  ('11111111-1111-1111-1111-111111111111', 'FRZ-HO', 'Frozen HO', 'Frozen', -6.20900, 106.84580, 50, 'Asia/Jakarta', 'FRZHO-6311'),
  ('11111111-1111-1111-1111-111111111111', 'PST-HO', 'Pastry HO', 'Pastry', -6.20905, 106.84585, 50, 'Asia/Jakarta', 'PSTHO-7742'),
  ('11111111-1111-1111-1111-111111111111', 'DSI-1', 'DSI-1 (Dimsum Inc 1)', 'Outlet F&B', -6.22970, 106.80950, 50, 'Asia/Jakarta', 'DSI1-1001'),
  ('11111111-1111-1111-1111-111111111111', 'DSI-2', 'DSI-2 (Dimsum Inc 2)', 'Outlet F&B', -6.19440, 106.82290, 50, 'Asia/Jakarta', 'DSI2-1002'),
  ('11111111-1111-1111-1111-111111111111', 'DSI-3', 'DSI-3 (Dimsum Inc 3)', 'Outlet F&B', -6.17830, 106.79150, 50, 'Asia/Jakarta', 'DSI3-1003'),
  ('11111111-1111-1111-1111-111111111111', 'DSI-4', 'DSI-4 (Dimsum Inc 4)', 'Outlet F&B', -6.28860, 106.66690, 50, 'Asia/Jakarta', 'DSI4-1004'),
  ('11111111-1111-1111-1111-111111111111', 'DSI-5', 'DSI-5 (Dimsum Inc 5)', 'Outlet F&B', -8.69130, 115.16820, 50, 'Asia/Makassar', 'DSI5-1005'),
  ('11111111-1111-1111-1111-111111111111', 'LUCKY-CAT', 'Lucky Cat', 'Outlet F&B', -6.22010, 106.83250, 55, 'Asia/Jakarta', 'LUCKY-3318'),
  ('11111111-1111-1111-1111-111111111111', 'SUPERCUP', 'SuperCup', 'Outlet F&B', -6.24420, 106.80060, 50, 'Asia/Jakarta', 'SCUP-9021'),
  ('11111111-1111-1111-1111-111111111111', 'SAJIVA', 'Sajiva', 'Outlet F&B', -6.26150, 106.81060, 50, 'Asia/Jakarta', 'SAJIVA-7710')
ON CONFLICT (company_id, code) DO NOTHING;

-- HR Admin: Usna
INSERT INTO employees (company_id, employee_code, full_name, email, role, position_title, account_status, pdp_consent_accepted, face_enrolled)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'HR-001',
  'Usna',
  'usna.hr@inaragroup.id',
  'HR_ADMIN',
  'HR Manager / Super Admin — Inara Group',
  'ACTIVE',
  true,
  true
) ON CONFLICT (company_id, employee_code) DO NOTHING;

-- Generate 5 karyawan per outlet (14 x 5 = 70 karyawan)
INSERT INTO employees (company_id, outlet_id, employee_code, full_name, role, position_title, account_status, pdp_consent_accepted, face_enrolled)
SELECT
  '11111111-1111-1111-1111-111111111111',
  o.id,
  'EMP-' || (100 + ((ROW_NUMBER() OVER (ORDER BY o.code, s.n)))),
  'Staf ' || o.code || ' #' || s.n,
  'EMPLOYEE',
  'Staff ' || o.name,
  'ACTIVE',
  true,
  true
FROM outlets o
CROSS JOIN generate_series(1, 5) AS s(n)
WHERE o.company_id = '11111111-1111-1111-1111-111111111111'
ON CONFLICT (company_id, employee_code) DO NOTHING;
