-- Subscription approval, lifecycle and plan quota enforcement.
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS max_teachers INTEGER NOT NULL DEFAULT 15 CHECK (max_teachers > 0),
  ADD COLUMN IF NOT EXISTS max_staff INTEGER NOT NULL DEFAULT 10 CHECK (max_staff > 0),
  ADD COLUMN IF NOT EXISTS max_users INTEGER NOT NULL DEFAULT 5 CHECK (max_users > 0),
  ADD COLUMN IF NOT EXISTS staff_count INTEGER NOT NULL DEFAULT 0 CHECK (staff_count >= 0),
  ADD COLUMN IF NOT EXISTS user_count INTEGER NOT NULL DEFAULT 0 CHECK (user_count >= 0),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_verified_by UUID REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE public.schools
  DROP CONSTRAINT IF EXISTS schools_subscription_status_check,
  ADD CONSTRAINT schools_subscription_status_check
    CHECK (subscription_status IN ('pending_approval', 'approved', 'active', 'inactive', 'suspended'));

ALTER TABLE public.schools
  DROP CONSTRAINT IF EXISTS schools_payment_status_check,
  ADD CONSTRAINT schools_payment_status_check
    CHECK (payment_status IN ('Paid', 'Pending', 'Due Soon', 'Overdue'));

ALTER TABLE public.schools
  ALTER COLUMN payment_status SET DEFAULT 'Pending';

UPDATE public.schools
SET
  max_students = CASE plan
    WHEN 'Basic' THEN 150
    WHEN 'Standard' THEN 400
    WHEN 'Premium' THEN 800
    ELSE max_students
  END,
  students_count = (SELECT COUNT(*) FROM public.students WHERE school_id = schools.id),
  teachers_count = (SELECT COUNT(*) FROM public.teachers WHERE school_id = schools.id),
  staff_count = (SELECT COUNT(*) FROM public.staff_members WHERE school_id = schools.id),
  user_count = (
    SELECT COUNT(*)
    FROM public.school_memberships
    WHERE school_id = schools.id AND role_name <> 'School Admin'
  ),
  max_teachers = CASE plan
    WHEN 'Basic' THEN 15
    WHEN 'Standard' THEN 40
    WHEN 'Premium' THEN 80
    ELSE max_teachers
  END,
  max_staff = CASE plan
    WHEN 'Basic' THEN 10
    WHEN 'Standard' THEN 25
    WHEN 'Premium' THEN 50
    ELSE max_staff
  END,
  max_users = CASE plan
    WHEN 'Basic' THEN 5
    WHEN 'Standard' THEN 15
    WHEN 'Premium' THEN 30
    ELSE max_users
  END,
  subscription_status = CASE
    WHEN status = 'Onboarding' THEN 'pending_approval'
    WHEN status = 'Suspended' THEN 'suspended'
    ELSE subscription_status
  END,
  payment_status = CASE
    WHEN status = 'Onboarding' THEN 'Pending'
    ELSE payment_status
  END;

CREATE INDEX IF NOT EXISTS idx_schools_subscription_status
  ON public.schools (subscription_status, subscription_end);

CREATE OR REPLACE FUNCTION public.enforce_school_plan_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  school_row RECORD;
  current_count BIGINT;
  resource_limit INTEGER;
  resource_label TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF TG_TABLE_NAME = 'school_memberships'
       AND OLD.school_id IS NOT DISTINCT FROM NEW.school_id
       AND (OLD.role_name <> 'School Admin') = (NEW.role_name <> 'School Admin') THEN
      RETURN NEW;
    ELSIF TG_TABLE_NAME <> 'school_memberships'
       AND OLD.school_id IS NOT DISTINCT FROM NEW.school_id THEN
      RETURN NEW;
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'school_memberships'
     AND (
       NEW.school_id IS NULL
       OR to_jsonb(NEW)->>'role_name' = 'School Admin'
     ) THEN
    RETURN NEW;
  END IF;

  SELECT
    subscription_status,
    subscription_end,
    status,
    max_students,
    max_teachers,
    max_staff,
    max_users
  INTO school_row
  FROM public.schools
  WHERE id = NEW.school_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'School does not exist.';
  END IF;

  IF school_row.subscription_status <> 'active'
     OR school_row.status = 'Suspended'
     OR school_row.subscription_end < CURRENT_DATE THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SUBSCRIPTION_INACTIVE';
  END IF;

  IF TG_TABLE_NAME = 'students' THEN
    resource_label := 'students';
    resource_limit := school_row.max_students;
    SELECT COUNT(*) INTO current_count
      FROM public.students
      WHERE school_id = NEW.school_id;
  ELSIF TG_TABLE_NAME = 'teachers' THEN
    resource_label := 'teachers';
    resource_limit := school_row.max_teachers;
    SELECT COUNT(*) INTO current_count
      FROM public.teachers
      WHERE school_id = NEW.school_id;
  ELSIF TG_TABLE_NAME = 'staff_members' THEN
    resource_label := 'staff';
    resource_limit := school_row.max_staff;
    SELECT COUNT(*) INTO current_count
      FROM public.staff_members
      WHERE school_id = NEW.school_id;
  ELSIF TG_TABLE_NAME = 'school_memberships' AND to_jsonb(NEW)->>'role_name' <> 'School Admin' THEN
    resource_label := 'users';
    resource_limit := school_row.max_users;
    SELECT COUNT(*) INTO current_count
      FROM public.school_memberships
      WHERE school_id = NEW.school_id
        AND role_name <> 'School Admin';
  ELSE
    RETURN NEW;
  END IF;

  IF current_count >= resource_limit THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'PLAN_LIMIT_REACHED',
      DETAIL = format('%s limit reached (%s).', resource_label, resource_limit);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_students_plan_capacity ON public.students;
CREATE TRIGGER trg_students_plan_capacity
  BEFORE INSERT OR UPDATE OF school_id ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_plan_capacity();

DROP TRIGGER IF EXISTS trg_teachers_plan_capacity ON public.teachers;
CREATE TRIGGER trg_teachers_plan_capacity
  BEFORE INSERT OR UPDATE OF school_id ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_plan_capacity();

DROP TRIGGER IF EXISTS trg_staff_members_plan_capacity ON public.staff_members;
CREATE TRIGGER trg_staff_members_plan_capacity
  BEFORE INSERT OR UPDATE OF school_id ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_plan_capacity();

DROP TRIGGER IF EXISTS trg_school_memberships_plan_capacity ON public.school_memberships;
CREATE TRIGGER trg_school_memberships_plan_capacity
  BEFORE INSERT OR UPDATE OF school_id, role_name ON public.school_memberships
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_plan_capacity();

CREATE OR REPLACE FUNCTION public.enforce_school_plan_update_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  student_count BIGINT;
  teacher_count BIGINT;
  staff_count BIGINT;
  user_count BIGINT;
BEGIN
  SELECT COUNT(*) INTO student_count FROM public.students WHERE school_id = OLD.id;
  SELECT COUNT(*) INTO teacher_count FROM public.teachers WHERE school_id = OLD.id;
  SELECT COUNT(*) INTO staff_count FROM public.staff_members WHERE school_id = OLD.id;
  SELECT COUNT(*) INTO user_count
    FROM public.school_memberships
    WHERE school_id = OLD.id AND role_name <> 'School Admin';

  IF student_count > NEW.max_students
     OR teacher_count > NEW.max_teachers
     OR staff_count > NEW.max_staff
     OR user_count > NEW.max_users THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'PLAN_LIMIT_BELOW_CURRENT_USAGE',
      DETAIL = format(
        'Current usage: students %s/%s, teachers %s/%s, staff %s/%s, additional users %s/%s.',
        student_count, NEW.max_students,
        teacher_count, NEW.max_teachers,
        staff_count, NEW.max_staff,
        user_count, NEW.max_users
      );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_schools_plan_update_capacity ON public.schools;
CREATE TRIGGER trg_schools_plan_update_capacity
  BEFORE UPDATE OF plan, max_students, max_teachers, max_staff, max_users
  ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_plan_update_capacity();

CREATE OR REPLACE FUNCTION public.sync_school_plan_counts()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  affected_school_id UUID;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.school_id IS DISTINCT FROM OLD.school_id THEN
    UPDATE public.schools
    SET
      students_count = (SELECT COUNT(*) FROM public.students WHERE school_id = OLD.school_id),
      teachers_count = (SELECT COUNT(*) FROM public.teachers WHERE school_id = OLD.school_id),
      staff_count = (SELECT COUNT(*) FROM public.staff_members WHERE school_id = OLD.school_id),
      user_count = (
        SELECT COUNT(*)
        FROM public.school_memberships
        WHERE school_id = OLD.school_id AND role_name <> 'School Admin'
      )
    WHERE id = OLD.school_id;
  END IF;

  affected_school_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.school_id ELSE NEW.school_id END;

  UPDATE public.schools
  SET
    students_count = (SELECT COUNT(*) FROM public.students WHERE school_id = affected_school_id),
    teachers_count = (SELECT COUNT(*) FROM public.teachers WHERE school_id = affected_school_id),
    staff_count = (SELECT COUNT(*) FROM public.staff_members WHERE school_id = affected_school_id),
    user_count = (
      SELECT COUNT(*)
      FROM public.school_memberships
      WHERE school_id = affected_school_id AND role_name <> 'School Admin'
    )
  WHERE id = affected_school_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_students_sync_school_counts ON public.students;
CREATE TRIGGER trg_students_sync_school_counts
  AFTER INSERT OR UPDATE OR DELETE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.sync_school_plan_counts();

DROP TRIGGER IF EXISTS trg_teachers_sync_school_counts ON public.teachers;
CREATE TRIGGER trg_teachers_sync_school_counts
  AFTER INSERT OR UPDATE OR DELETE ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.sync_school_plan_counts();

DROP TRIGGER IF EXISTS trg_staff_members_sync_school_counts ON public.staff_members;
CREATE TRIGGER trg_staff_members_sync_school_counts
  AFTER INSERT OR UPDATE OR DELETE ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_school_plan_counts();

DROP TRIGGER IF EXISTS trg_school_memberships_sync_school_counts ON public.school_memberships;
CREATE TRIGGER trg_school_memberships_sync_school_counts
  AFTER INSERT OR UPDATE OR DELETE ON public.school_memberships
  FOR EACH ROW EXECUTE FUNCTION public.sync_school_plan_counts();
