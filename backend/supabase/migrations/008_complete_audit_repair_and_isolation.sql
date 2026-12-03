-- ============================================================================
-- DevNixEdu Multi-School SaaS Platform
-- Migration 008: Complete Audit Repair, Identity Linking, Subscription Engine,
-- Multi-Tenant Notifications, Payment Ledger, RLS & Performance Indexes
--
-- SAFE & ADDITIVE ONLY: Does NOT drop tables or destroy production records.
-- ============================================================================

-- 1. USERS: Add password rotation & email change verification support
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pending_email TEXT,
  ADD COLUMN IF NOT EXISTS pending_email_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS pending_email_expires_at TIMESTAMPTZ;

-- 2. STUDENTS & TEACHERS: Add user_id + dedicated student_email linking
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS student_email TEXT;

ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_school_student_email_unique
  ON public.students (school_id, LOWER(student_email))
  WHERE student_email IS NOT NULL AND BTRIM(student_email) <> '';

CREATE INDEX IF NOT EXISTS idx_students_user_id ON public.students(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_teachers_user_id ON public.teachers(user_id) WHERE user_id IS NOT NULL;

-- 3. SCHOOL MEMBERSHIPS: Fix partial unique index ON CONFLICT (42P10) failure
-- PostgreSQL treats NULL school_id rows as distinct in a standard UNIQUE constraint,
-- so Super Admin platform rows (school_id IS NULL) continue working while
-- PostgREST ON CONFLICT (user_id, school_id) succeeds reliably.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'school_memberships_user_school_unique'
      AND conrelid = 'public.school_memberships'::regclass
  ) THEN
    -- Remove any accidental exact duplicate (user_id, school_id) rows keeping the earliest
    DELETE FROM public.school_memberships a
    USING public.school_memberships b
    WHERE a.ctid > b.ctid
      AND a.user_id = b.user_id
      AND a.school_id IS NOT NULL
      AND a.school_id = b.school_id;

    ALTER TABLE public.school_memberships
      ADD CONSTRAINT school_memberships_user_school_unique UNIQUE (user_id, school_id);
  END IF;
END $$;

ALTER TABLE public.school_memberships
  ADD COLUMN IF NOT EXISTS is_primary_owner BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS owner_access_level TEXT NOT NULL DEFAULT 'member';

-- Backfill is_primary_owner for existing schools based on schools.owner_email
UPDATE public.school_memberships m
SET is_primary_owner = TRUE,
    owner_access_level = 'primary_owner'
FROM public.schools s
JOIN public.users u ON LOWER(u.email) = LOWER(s.owner_email)
WHERE m.school_id = s.id
  AND m.user_id = u.id
  AND m.role_name IN ('School Admin', 'School Owner')
  AND m.is_primary_owner = FALSE;

-- Fallback: if any school has School Admin memberships but none marked primary, mark the earliest one
WITH missing_primary AS (
  SELECT DISTINCT ON (m.school_id) m.id
  FROM public.school_memberships m
  WHERE m.school_id IS NOT NULL
    AND m.role_name IN ('School Admin', 'School Owner')
    AND NOT EXISTS (
      SELECT 1 FROM public.school_memberships p
      WHERE p.school_id = m.school_id AND p.is_primary_owner = TRUE
    )
  ORDER BY m.school_id, m.created_at ASC
)
UPDATE public.school_memberships
SET is_primary_owner = TRUE,
    owner_access_level = 'primary_owner'
WHERE id IN (SELECT id FROM missing_primary);

UPDATE public.school_memberships
SET owner_access_level = 'partner_owner'
WHERE school_id IS NOT NULL
  AND role_name IN ('School Admin', 'School Owner', 'School Partner')
  AND is_primary_owner = FALSE
  AND owner_access_level = 'member';

-- 4. STUDENT-PARENT RELATIONSHIP TABLE (Normalized many-to-many per school)
CREATE TABLE IF NOT EXISTS public.student_parents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES public.parents(id) ON DELETE CASCADE,
  relation TEXT NOT NULL DEFAULT 'Guardian',
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, student_id, parent_id)
);

CREATE INDEX IF NOT EXISTS idx_student_parents_school_student ON public.student_parents(school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_student_parents_school_parent ON public.student_parents(school_id, parent_id);

-- Safely backfill student_parents from existing parents.linked_student_ids
INSERT INTO public.student_parents (school_id, student_id, parent_id, relation, is_primary)
SELECT p.school_id, s.id, p.id, COALESCE(NULLIF(s.guardian_relation, ''), 'Guardian'), TRUE
FROM public.parents p
CROSS JOIN LATERAL unnest(COALESCE(p.linked_student_ids, '{}')) AS sid
JOIN public.students s ON s.id = sid AND s.school_id = p.school_id
ON CONFLICT (school_id, student_id, parent_id) DO NOTHING;

-- 5. SUBSCRIPTION PLANS CATALOG (Super Admin configurable)
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  monthly_price_pkr INTEGER NOT NULL DEFAULT 0 CHECK (monthly_price_pkr >= 0),
  yearly_price_pkr INTEGER NOT NULL DEFAULT 0 CHECK (yearly_price_pkr >= 0),
  default_duration_days INTEGER NOT NULL DEFAULT 30 CHECK (default_duration_days >= 0),
  monthly_student_limit INTEGER NOT NULL DEFAULT 100 CHECK (monthly_student_limit >= 0),
  max_students INTEGER NOT NULL DEFAULT 300 CHECK (max_students >= 0),
  max_teachers INTEGER NOT NULL DEFAULT 25 CHECK (max_teachers >= 0),
  max_staff INTEGER NOT NULL DEFAULT 20 CHECK (max_staff >= 0),
  max_additional_owners INTEGER NOT NULL DEFAULT 5 CHECK (max_additional_owners >= 0),
  enabled_features TEXT[] NOT NULL DEFAULT ARRAY['students','teachers','attendance','exams','fees','timetable','announcements','reports','documents'],
  disabled_features TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive', 'Archived')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.subscription_plans (
  code, name, description, monthly_price_pkr, yearly_price_pkr, default_duration_days,
  monthly_student_limit, max_students, max_teachers, max_staff, max_additional_owners, sort_order
) VALUES
  ('Basic', 'Basic Campus Plan', 'Essential school ERP for growing academies', 1999, 21589, 30, 100, 300, 25, 20, 5, 1),
  ('Standard', 'Standard School Plan', 'Full multi-department ERP for established schools', 3499, 37789, 30, 200, 600, 60, 40, 5, 2),
  ('Premium', 'Premium Enterprise Plan', 'High-capacity campus suite with full analytics', 4999, 53989, 30, 400, 1500, 150, 100, 5, 3),
  ('Custom', 'Custom Negotiated Plan', 'Tailored limits and billing terms set by Super Admin', 7999, 86389, 30, 300, 2500, 250, 150, 5, 4)
ON CONFLICT (code) DO NOTHING;

-- 6. SCHOOLS: Add configurable limits, timezone, feature flags & rejected status
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS monthly_student_limit INTEGER NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS max_additional_owners INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS enabled_features TEXT[] NOT NULL DEFAULT ARRAY['students','teachers','attendance','exams','fees','timetable','announcements','reports','documents'],
  ADD COLUMN IF NOT EXISTS disabled_features TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.subscription_plans(id) ON DELETE SET NULL;

-- Update subscription_status CHECK constraint to allow 'rejected'
ALTER TABLE public.schools
  DROP CONSTRAINT IF EXISTS schools_subscription_status_check;

ALTER TABLE public.schools
  ADD CONSTRAINT schools_subscription_status_check
  CHECK (subscription_status IN ('pending_approval', 'approved', 'rejected', 'active', 'inactive', 'expired', 'suspended'));

-- Backfill plan-based monthly student limits cleanly for existing rows
UPDATE public.schools
SET monthly_student_limit = CASE plan
      WHEN 'Basic' THEN 100
      WHEN 'Standard' THEN 200
      WHEN 'Premium' THEN 400
      ELSE 300
    END
WHERE monthly_student_limit = 200 AND plan IN ('Basic', 'Premium', 'Custom');

-- 7. SUBSCRIPTION HISTORY (Immutable audit trail of subscription & plan transitions)
CREATE TABLE IF NOT EXISTS public.subscription_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  old_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  new_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscription_history_school ON public.subscription_history(school_id, created_at DESC);

-- 8. TENANT-SCOPED NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  recipient_user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_role TEXT,
  audience TEXT NOT NULL DEFAULT 'school_admins',
  category TEXT NOT NULL DEFAULT 'general',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe_key
  ON public.notifications (dedupe_key)
  WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_school_created
  ON public.notifications (school_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (recipient_user_id, is_read, created_at DESC)
  WHERE recipient_user_id IS NOT NULL;

-- 9. FEE PAYMENTS LEDGER (Partial & multiple payments, idempotency, receipts)
ALTER TABLE public.fee_records
  ADD COLUMN IF NOT EXISTS due_date DATE,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_fee_records_idempotency
  ON public.fee_records (school_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.fee_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  fee_record_id UUID NOT NULL REFERENCES public.fee_records(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  amount_pkr NUMERIC(12,2) NOT NULL CHECK (amount_pkr > 0),
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  reference_no TEXT NOT NULL DEFAULT '',
  receipt_no TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_fee_payments_idempotency
  ON public.fee_payments (school_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_fee_payments_record
  ON public.fee_payments (school_id, fee_record_id, paid_at DESC);

-- 10. AUDIT LOGS: Add old_value/new_value & enforce immutability
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS old_value JSONB,
  ADD COLUMN IF NOT EXISTS new_value JSONB;

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'AUDIT_LOG_IMMUTABLE: Audit logs cannot be deleted.';
  END IF;
  -- Allow ONLY ON DELETE SET NULL cascade clearing school_id or actor_user_id
  IF TG_OP = 'UPDATE' THEN
    IF OLD.action = NEW.action
      AND OLD.module = NEW.module
      AND OLD.entity_type IS NOT DISTINCT FROM NEW.entity_type
      AND OLD.entity_id IS NOT DISTINCT FROM NEW.entity_id
      AND OLD.metadata IS NOT DISTINCT FROM NEW.metadata
      AND OLD.old_value IS NOT DISTINCT FROM NEW.old_value
      AND OLD.new_value IS NOT DISTINCT FROM NEW.new_value
      AND (NEW.school_id IS NULL OR NEW.actor_user_id IS NULL)
    THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'AUDIT_LOG_IMMUTABLE: Audit logs are append-only and cannot be modified.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 11. CMS SCHEMA RECONCILIATION (fixes column mismatch in settings.routes.ts)
ALTER TABLE public.client_video_reviews
  ADD COLUMN IF NOT EXISTS designation TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS quote TEXT,
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS video_source_type TEXT DEFAULT 'link',
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS highlight_metric TEXT;

ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS meta_title TEXT,
  ADD COLUMN IF NOT EXISTS meta_description TEXT,
  ADD COLUMN IF NOT EXISTS content JSONB;

-- 12. FIX PLAN CAPACITY & SUBSCRIPTION TRIGGERS
-- Critical bug fix: user_count MUST ONLY count additional School Owner / Partner seats
-- (NOT Teachers, Students, Parents, or Primary Owner!).
CREATE OR REPLACE FUNCTION public.enforce_school_plan_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_school public.schools%ROWTYPE;
  v_current_count INTEGER := 0;
  v_limit INTEGER := 0;
  v_label TEXT := '';
BEGIN
  IF NEW.school_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT *
  INTO v_school
  FROM public.schools
  WHERE id = NEW.school_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- On school_memberships, ONLY enforce additional Owner/Partner seat cap (not Students/Teachers/Parents)
  IF TG_TABLE_NAME = 'school_memberships' THEN
    IF NEW.role_name NOT IN ('School Admin', 'School Owner', 'School Partner') OR COALESCE(NEW.is_primary_owner, FALSE) = TRUE THEN
      RETURN NEW;
    END IF;
    IF COALESCE(NEW.status, 'Active') <> 'Active' THEN
      RETURN NEW;
    END IF;
    SELECT COUNT(*)::INTEGER
    INTO v_current_count
    FROM public.school_memberships
    WHERE school_id = NEW.school_id
      AND status = 'Active'
      AND role_name IN ('School Admin', 'School Owner', 'School Partner')
      AND COALESCE(is_primary_owner, FALSE) = FALSE
      AND id <> NEW.id;
    v_limit := GREATEST(0, COALESCE(v_school.max_additional_owners, 5));
    v_label := 'additional school owner/partner';
    IF v_current_count >= v_limit THEN
      RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Maximum % limit (%) reached for your current plan.', v_label, v_limit
        USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
  END IF;

  -- Enforce active & non-expired subscription for operational entity inserts
  IF v_school.subscription_status IN ('pending_approval', 'approved', 'rejected', 'inactive', 'suspended')
     OR v_school.status = 'Suspended' THEN
    RAISE EXCEPTION 'SUBSCRIPTION_INACTIVE: School access is not active (%).', v_school.subscription_status
      USING ERRCODE = 'P0001';
  END IF;

  IF v_school.subscription_status = 'expired'
     OR (v_school.subscription_end IS NOT NULL AND v_school.subscription_end < CURRENT_DATE) THEN
    RAISE EXCEPTION 'SUBSCRIPTION_EXPIRED_READ_ONLY: Subscription expired. Renew to add new records.'
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_TABLE_NAME = 'students' THEN
    SELECT COUNT(*)::INTEGER INTO v_current_count
    FROM public.students
    WHERE school_id = NEW.school_id AND id <> NEW.id;
    v_limit := GREATEST(0, COALESCE(v_school.max_students, 0));
    v_label := 'student';
  ELSIF TG_TABLE_NAME = 'teachers' THEN
    SELECT COUNT(*)::INTEGER INTO v_current_count
    FROM public.teachers
    WHERE school_id = NEW.school_id AND id <> NEW.id;
    v_limit := GREATEST(0, COALESCE(v_school.max_teachers, 0));
    v_label := 'teacher';
  ELSIF TG_TABLE_NAME = 'staff_members' THEN
    SELECT COUNT(*)::INTEGER INTO v_current_count
    FROM public.staff_members
    WHERE school_id = NEW.school_id AND id <> NEW.id;
    v_limit := GREATEST(0, COALESCE(v_school.max_staff, 0));
    v_label := 'staff';
  ELSE
    RETURN NEW;
  END IF;

  IF v_limit > 0 AND v_current_count >= v_limit THEN
    RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Maximum % limit (%) reached for your current plan.', v_label, v_limit
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_school_plan_update_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_students INTEGER;
  v_teachers INTEGER;
  v_staff INTEGER;
  v_owners INTEGER;
BEGIN
  IF NEW.max_students IS DISTINCT FROM OLD.max_students
     OR NEW.max_teachers IS DISTINCT FROM OLD.max_teachers
     OR NEW.max_staff IS DISTINCT FROM OLD.max_staff
     OR NEW.max_additional_owners IS DISTINCT FROM OLD.max_additional_owners THEN

    SELECT COUNT(*)::INTEGER INTO v_students FROM public.students WHERE school_id = NEW.id;
    SELECT COUNT(*)::INTEGER INTO v_teachers FROM public.teachers WHERE school_id = NEW.id;
    SELECT COUNT(*)::INTEGER INTO v_staff FROM public.staff_members WHERE school_id = NEW.id;
    SELECT COUNT(*)::INTEGER INTO v_owners
      FROM public.school_memberships
      WHERE school_id = NEW.id
        AND status = 'Active'
        AND role_name IN ('School Admin', 'School Owner', 'School Partner')
        AND COALESCE(is_primary_owner, FALSE) = FALSE;

    NEW.students_count := v_students;
    NEW.teachers_count := v_teachers;
    NEW.staff_count := v_staff;
    NEW.user_count := v_owners;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_school_plan_counts()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_school_id UUID;
BEGIN
  v_school_id := COALESCE(NEW.school_id, OLD.school_id);
  IF v_school_id IS NULL THEN
    RETURN NULL;
  END IF;

  UPDATE public.schools
  SET
    students_count = (SELECT COUNT(*)::INTEGER FROM public.students WHERE school_id = v_school_id),
    teachers_count = (SELECT COUNT(*)::INTEGER FROM public.teachers WHERE school_id = v_school_id),
    staff_count = (SELECT COUNT(*)::INTEGER FROM public.staff_members WHERE school_id = v_school_id),
    user_count = (
      SELECT COUNT(*)::INTEGER
      FROM public.school_memberships
      WHERE school_id = v_school_id
        AND status = 'Active'
        AND role_name IN ('School Admin', 'School Owner', 'School Partner')
        AND COALESCE(is_primary_owner, FALSE) = FALSE
    )
  WHERE id = v_school_id;

  RETURN NULL;
END;
$$;

-- Re-sync existing school counts immediately
UPDATE public.schools s
SET
  students_count = COALESCE((SELECT COUNT(*)::INTEGER FROM public.students st WHERE st.school_id = s.id), 0),
  teachers_count = COALESCE((SELECT COUNT(*)::INTEGER FROM public.teachers t WHERE t.school_id = s.id), 0),
  staff_count = COALESCE((SELECT COUNT(*)::INTEGER FROM public.staff_members sf WHERE sf.school_id = s.id), 0),
  user_count = COALESCE((
    SELECT COUNT(*)::INTEGER FROM public.school_memberships m
    WHERE m.school_id = s.id
      AND m.status = 'Active'
      AND m.role_name IN ('School Admin', 'School Owner', 'School Partner')
      AND COALESCE(m.is_primary_owner, FALSE) = FALSE
  ), 0);

-- 13. UPDATE ATOMIC SUBSCRIPTION RPC TO ALLOW 0 DAYS, REJECT, INCREASE/DECREASE & EXPIRY DATE
CREATE OR REPLACE FUNCTION public.manage_school_subscription_atomic(
  p_school_id UUID,
  p_action TEXT,
  p_duration_days INTEGER DEFAULT NULL,
  p_mark_paid BOOLEAN DEFAULT NULL,
  p_actor_user_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_expiry_date DATE DEFAULT NULL
)
RETURNS public.schools
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school public.schools%ROWTYPE;
  v_updated public.schools%ROWTYPE;
  v_today DATE := (NOW() AT TIME ZONE 'UTC')::DATE;
  v_days INTEGER;
  v_end_date DATE;
  v_next_sub_status TEXT;
  v_next_school_status TEXT;
  v_next_payment_status TEXT;
  v_old_snapshot JSONB;
  v_new_snapshot JSONB;
BEGIN
  SELECT *
  INTO v_school
  FROM public.schools
  WHERE id = p_school_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SCHOOL_NOT_FOUND: School not found.' USING ERRCODE = 'P0002';
  END IF;

  v_old_snapshot := jsonb_build_object(
    'subscription_status', v_school.subscription_status,
    'status', v_school.status,
    'subscription_start', v_school.subscription_start,
    'subscription_end', v_school.subscription_end,
    'payment_status', v_school.payment_status,
    'plan', v_school.plan
  );

  v_next_payment_status := COALESCE(v_school.payment_status, 'Pending');

  IF p_action = 'approve' THEN
    IF v_school.subscription_status NOT IN ('pending_approval', 'rejected', 'inactive') THEN
      RAISE EXCEPTION 'INVALID_SUBSCRIPTION_TRANSITION: Cannot approve from %.', v_school.subscription_status USING ERRCODE = '22023';
    END IF;
    v_next_sub_status := 'approved';
    v_next_school_status := 'Trial';
    UPDATE public.schools
    SET subscription_status = v_next_sub_status,
        status = v_next_school_status,
        approved_at = NOW(),
        approved_by = p_actor_user_id,
        rejection_reason = NULL
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSIF p_action = 'reject' THEN
    v_next_sub_status := 'rejected';
    v_next_school_status := 'Suspended';
    UPDATE public.schools
    SET subscription_status = v_next_sub_status,
        status = v_next_school_status,
        rejection_reason = COALESCE(NULLIF(BTRIM(p_reason), ''), 'Application rejected by Super Admin')
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSIF p_action IN ('activate', 'reactivate') THEN
    v_days := COALESCE(p_duration_days, CASE WHEN v_school.billing_cycle = 'Yearly' THEN 365 ELSE 30 END);
    IF v_days < 0 OR v_days > 3650 THEN
      RAISE EXCEPTION 'INVALID_DURATION: Subscription duration must be between 0 and 3650 days.' USING ERRCODE = '22023';
    END IF;
    IF p_mark_paid IS TRUE THEN
      v_next_payment_status := 'Paid';
    ELSIF p_mark_paid IS FALSE THEN
      v_next_payment_status := 'Pending';
    END IF;
    IF v_days = 0 THEN
      v_end_date := v_today - 1;
      v_next_sub_status := 'expired';
      v_next_school_status := 'Active';
    ELSE
      v_end_date := v_today + v_days;
      v_next_sub_status := 'active';
      v_next_school_status := 'Active';
    END IF;

    UPDATE public.schools
    SET subscription_status = v_next_sub_status,
        status = v_next_school_status,
        payment_status = v_next_payment_status,
        subscription_start = v_today,
        subscription_end = v_end_date,
        approved_at = COALESCE(approved_at, NOW()),
        approved_by = COALESCE(approved_by, p_actor_user_id),
        activated_at = NOW(),
        activated_by = p_actor_user_id,
        suspended_at = NULL,
        rejection_reason = NULL
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSIF p_action = 'set_duration' THEN
    IF p_duration_days IS NULL OR p_duration_days < 0 OR p_duration_days > 3650 THEN
      RAISE EXCEPTION 'INVALID_DURATION: Remaining days must be between 0 and 3650.' USING ERRCODE = '22023';
    END IF;
    IF p_duration_days = 0 THEN
      v_end_date := v_today - 1;
      v_next_sub_status := CASE
        WHEN v_school.subscription_status IN ('pending_approval', 'rejected', 'inactive', 'suspended') THEN v_school.subscription_status
        ELSE 'expired'
      END;
    ELSE
      v_end_date := v_today + p_duration_days;
      v_next_sub_status := CASE
        WHEN v_school.subscription_status IN ('expired', 'active') THEN 'active'
        ELSE v_school.subscription_status
      END;
    END IF;

    UPDATE public.schools
    SET subscription_end = v_end_date,
        subscription_status = v_next_sub_status,
        payment_status = CASE WHEN p_mark_paid IS TRUE THEN 'Paid' WHEN p_mark_paid IS FALSE THEN 'Pending' ELSE payment_status END
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSIF p_action = 'set_expiry_date' THEN
    IF p_expiry_date IS NULL THEN
      RAISE EXCEPTION 'INVALID_EXPIRY_DATE: Expiry date is required.' USING ERRCODE = '22023';
    END IF;
    v_end_date := p_expiry_date;
    v_next_sub_status := CASE
      WHEN v_school.subscription_status IN ('pending_approval', 'rejected', 'inactive', 'suspended') THEN v_school.subscription_status
      WHEN v_end_date < v_today THEN 'expired'
      ELSE 'active'
    END;
    UPDATE public.schools
    SET subscription_end = v_end_date,
        subscription_status = v_next_sub_status
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSIF p_action = 'deactivate' THEN
    UPDATE public.schools
    SET subscription_status = 'inactive',
        status = 'Suspended',
        suspended_at = NOW()
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSIF p_action = 'suspend' THEN
    UPDATE public.schools
    SET subscription_status = 'suspended',
        status = 'Suspended',
        suspended_at = NOW()
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSIF p_action = 'toggle_payment' THEN
    v_next_payment_status := CASE
      WHEN p_mark_paid IS TRUE THEN 'Paid'
      WHEN p_mark_paid IS FALSE THEN 'Pending'
      WHEN v_school.payment_status = 'Paid' THEN 'Pending'
      ELSE 'Paid'
    END;
    UPDATE public.schools
    SET payment_status = v_next_payment_status
    WHERE id = p_school_id
    RETURNING * INTO v_updated;

  ELSE
    RAISE EXCEPTION 'INVALID_SUBSCRIPTION_ACTION: Unsupported action %.', p_action USING ERRCODE = '22023';
  END IF;

  v_new_snapshot := jsonb_build_object(
    'subscription_status', v_updated.subscription_status,
    'status', v_updated.status,
    'subscription_start', v_updated.subscription_start,
    'subscription_end', v_updated.subscription_end,
    'payment_status', v_updated.payment_status,
    'plan', v_updated.plan
  );

  INSERT INTO public.subscription_history (school_id, actor_user_id, action, old_value, new_value, notes)
  VALUES (p_school_id, p_actor_user_id, p_action, v_old_snapshot, v_new_snapshot, p_reason);

  RETURN v_updated;
END;
$$;

-- 14. EXPLICIT MULTI-TENANT RLS POLICIES (Defense-in-Depth)
-- Backend executes via service_role (which bypasses RLS while enforcing tenant scoping in middleware/queries).
-- Explicit policies ensure authenticated Supabase JWTs or session-scoped queries can NEVER cross tenant boundaries.
CREATE OR REPLACE FUNCTION public.current_tenant_school_id()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_school_id', true), '')::UUID;
$$;

ALTER TABLE public.student_parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  school_tables TEXT[] := ARRAY[
    'school_brandings', 'academic_sessions', 'subjects', 'classes',
    'students', 'teachers', 'staff_members', 'parents', 'student_parents',
    'student_attendance', 'staff_attendance', 'fee_structures', 'fee_records',
    'fee_payments', 'incomes', 'expenses', 'exam_schedules', 'exam_results',
    'timetable_slots', 'announcements', 'notifications', 'subscription_history',
    'school_memberships', 'file_uploads'
  ];
BEGIN
  FOREACH tbl IN ARRAY school_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_select ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_write ON public.%I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_select ON public.%I FOR SELECT TO authenticated USING (school_id IS NOT NULL AND school_id = public.current_tenant_school_id())',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY tenant_isolation_write ON public.%I FOR ALL TO authenticated USING (school_id IS NOT NULL AND school_id = public.current_tenant_school_id()) WITH CHECK (school_id IS NOT NULL AND school_id = public.current_tenant_school_id())',
      tbl
    );
  END LOOP;
END $$;

-- 15. PERFORMANCE INDEXES (Multi-Tenant Pagination & Queries)
CREATE INDEX IF NOT EXISTS idx_students_school_created ON public.students(school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_students_school_class ON public.students(school_id, class_name, section);
CREATE INDEX IF NOT EXISTS idx_students_school_guardian_email ON public.students(school_id, LOWER(guardian_email)) WHERE guardian_email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_teachers_school_created ON public.teachers(school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teachers_school_email ON public.teachers(school_id, LOWER(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_fee_records_school_student ON public.fee_records(school_id, student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fee_records_school_status ON public.fee_records(school_id, status);
CREATE INDEX IF NOT EXISTS idx_announcements_school_created ON public.announcements(school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_schedules_school_start ON public.exam_schedules(school_id, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_memberships_school_role_status ON public.school_memberships(school_id, role_name, status);
CREATE INDEX IF NOT EXISTS idx_schools_sub_status_end ON public.schools(subscription_status, subscription_end);
CREATE INDEX IF NOT EXISTS idx_audit_logs_school_created ON public.audit_logs(school_id, created_at DESC);
