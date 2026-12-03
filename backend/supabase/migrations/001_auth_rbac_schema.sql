-- ==============================================================================
-- Migration 001: Custom Authentication, Multi-School Tenants & RBAC Schema
-- Database: Supabase PostgreSQL (Accessed exclusively via backend Service Role)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -------------------------------Database migrations have not been applied. Run backend/supabase/migrations/001 through 004 in the Supabase SQL editor.
-----------------------------------------------
-- 1. Schools (Multi-Tenant Root Table)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE,
  city TEXT NOT NULL DEFAULT 'Lahore',
  address TEXT NOT NULL DEFAULT '',
  logo_path TEXT,
  logo_url TEXT,
  plan TEXT NOT NULL DEFAULT 'Basic' CHECK (plan IN ('Basic', 'Standard', 'Premium', 'Custom')),
  billing_cycle TEXT NOT NULL DEFAULT 'Monthly' CHECK (billing_cycle IN ('Monthly', 'Yearly')),
  students_count INTEGER NOT NULL DEFAULT 0 CHECK (students_count >= 0),
  teachers_count INTEGER NOT NULL DEFAULT 0 CHECK (teachers_count >= 0),
  max_students INTEGER NOT NULL DEFAULT 250 CHECK (max_students > 0),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Trial', 'Suspended', 'Onboarding')),
  admin_name TEXT NOT NULL DEFAULT '',
  owner_email TEXT NOT NULL DEFAULT '',
  owner_phone TEXT NOT NULL DEFAULT '',
  monthly_fee_pkr INTEGER NOT NULL DEFAULT 1999 CHECK (monthly_fee_pkr >= 0),
  subscription_start DATE NOT NULL DEFAULT CURRENT_DATE,
  subscription_end DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days')::DATE,
  payment_status TEXT NOT NULL DEFAULT 'Paid' CHECK (payment_status IN ('Paid', 'Due Soon', 'Overdue')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_schools_status ON public.schools (status);
CREATE INDEX IF NOT EXISTS idx_schools_owner_email ON public.schools (LOWER(owner_email));

DROP TRIGGER IF EXISTS trg_schools_updated_at ON public.schools;
CREATE TRIGGER trg_schools_updated_at
  BEFORE UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 2. Users (Custom Identity Table — Independent from Supabase Auth)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  designation TEXT NOT NULL DEFAULT '',
  avatar_path TEXT,
  is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  login_alert_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON public.users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_status ON public.users (status, is_active);

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. Roles & Granular Permissions (Platform + School + Custom Roles)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('platform', 'school')),
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_platform_slug
  ON public.roles (LOWER(slug)) WHERE school_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_school_slug
  ON public.roles (school_id, LOWER(slug)) WHERE school_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_roles_updated_at ON public.roles;
CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.role_permission_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID REFERENCES public.roles(id) ON DELETE SET NULL,
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  change_type TEXT NOT NULL,
  permissions_snapshot JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_role_perm_hist_school ON public.role_permission_history (school_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 4. School Memberships (Multi-School User Authorization)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  role_id UUID REFERENCES public.roles(id) ON DELETE SET NULL,
  role_name TEXT NOT NULL,
  designation TEXT NOT NULL DEFAULT '',
  permissions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  assigned_classes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  linked_student_ids UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended', 'Invited')),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_memberships_user_school
  ON public.school_memberships (user_id, school_id) WHERE school_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_memberships_user_platform
  ON public.school_memberships (user_id, role_name) WHERE school_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_memberships_school_id ON public.school_memberships (school_id);
CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON public.school_memberships (user_id);

DROP TRIGGER IF EXISTS trg_memberships_updated_at ON public.school_memberships;
CREATE TRIGGER trg_memberships_updated_at
  BEFORE UPDATE ON public.school_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 5. Sessions, Rotating Refresh Tokens, Verification & Reset Tokens, Login History
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  active_school_id UUID REFERENCES public.schools(id) ON DELETE SET NULL,
  device_label TEXT NOT NULL DEFAULT 'Web Browser',
  device_fingerprint TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON public.user_sessions (user_id, is_revoked);

CREATE TABLE IF NOT EXISTS public.refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.user_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  family_id UUID NOT NULL,
  replaced_by_token_id UUID,
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family ON public.refresh_tokens (family_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON public.refresh_tokens (user_id);

CREATE TABLE IF NOT EXISTS public.email_verification_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_verify_user ON public.email_verification_tokens (user_id);

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pwd_reset_user ON public.password_reset_tokens (user_id);

CREATE TABLE IF NOT EXISTS public.login_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  role_name TEXT NOT NULL DEFAULT 'Unknown',
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  device_fingerprint TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Success', 'Blocked', 'Failed')),
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_history_user ON public.login_history (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_history_email ON public.login_history (LOWER(email), created_at DESC);

-- ------------------------------------------------------------------------------
-- 6. Seed Default Permissions & System Roles
-- ------------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, action, description) VALUES
  ('platform:manage', 'platform', 'manage', 'Full platform-wide administration across all schools'),
  ('schools:manage', 'schools', 'manage', 'Create, update, suspend, and manage tenant schools'),
  ('roles:manage', 'roles', 'manage', 'Create custom roles and assign permissions'),
  ('branding', 'branding', 'manage', 'Manage school branding, header/footer, logo, and settings'),
  ('academics', 'academics', 'manage', 'Manage academic sessions, classes, sections, and subjects'),
  ('students', 'students', 'manage', 'Manage student admissions, profiles, promotions, and records'),
  ('teachers', 'teachers', 'manage', 'Manage teacher profiles, assignments, and schedules'),
  ('attendance', 'attendance', 'manage', 'Mark and review daily student and staff attendance'),
  ('exams', 'exams', 'manage', 'Create exam schedules, enter marks, and publish results'),
  ('timetable', 'timetable', 'manage', 'Create and update class timetables'),
  ('fees', 'fees', 'manage', 'Manage fee structures, vouchers, receipts, and payments'),
  ('expenses', 'expenses', 'manage', 'Manage school income and expense ledgers'),
  ('documents', 'documents', 'manage', 'Generate ID cards, report cards, certificates, and files'),
  ('announcements', 'announcements', 'manage', 'Publish school notices and announcements'),
  ('reports', 'reports', 'view', 'Access financial, academic, and operational reports'),
  ('staff-access', 'staff-access', 'manage', 'Provision staff accounts and assign permissions'),
  ('security', 'security', 'manage', 'Inspect school audit logs, login history, and backups')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.roles (school_id, name, slug, scope, is_system, description) VALUES
  (NULL, 'Super Admin', 'super-admin', 'platform', TRUE, 'Full platform control across all schools'),
  (NULL, 'Platform Admin', 'platform-admin', 'platform', TRUE, 'Platform operations & onboarding administrator'),
  (NULL, 'School Admin', 'school-admin', 'school', TRUE, 'Complete control inside assigned school'),
  (NULL, 'Principal', 'principal', 'school', TRUE, 'Executive academic & operations lead for assigned school'),
  (NULL, 'Vice Principal', 'vice-principal', 'school', TRUE, 'Deputy academic & campus lead'),
  (NULL, 'Teacher', 'teacher', 'school', TRUE, 'Scoped to assigned classes for attendance, exams & homework'),
  (NULL, 'Accountant', 'accountant', 'school', TRUE, 'Fees, receipts, income, expenses & financial reports'),
  (NULL, 'Receptionist', 'receptionist', 'school', TRUE, 'Admissions, registrations, ID cards & parent notices'),
  (NULL, 'Librarian', 'librarian', 'school', TRUE, 'Campus library & student academic resources'),
  (NULL, 'HR Manager', 'hr-manager', 'school', TRUE, 'Teachers, campus staff & staff attendance management'),
  (NULL, 'Parent', 'parent', 'school', TRUE, 'Read-only access to linked children attendance, results & fees'),
  (NULL, 'Student', 'student', 'school', TRUE, 'Personal academic profile, timetable, homework & results'),
  (NULL, 'Staff', 'staff', 'school', TRUE, 'Personal campus staff attendance, duties & notices')
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------------------------
-- 7. Enable Row Level Security (Blocks direct anon/public Supabase access)
--    Backend uses SUPABASE_SERVICE_ROLE_KEY and enforces strict tenant checks.
-- ------------------------------------------------------------------------------
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permission_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_verification_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;
