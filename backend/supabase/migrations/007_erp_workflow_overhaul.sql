-- ==============================================================================
-- Migration 007: ERP Workflow Overhaul (Free Fees, Daily Timetable, Stamps,
-- Dismissible Notifications & Extended Student Lifecycle Statuses)
-- ==============================================================================

-- 1. Extend students.fee_status & students.status CHECK constraints
DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.students'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%fee_status%'
        OR pg_get_constraintdef(oid) ILIKE '%status%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.students DROP CONSTRAINT IF EXISTS %I;', c_name);
  END LOOP;
END $$;

ALTER TABLE public.students
  ADD CONSTRAINT students_fee_status_check
    CHECK (fee_status IN ('Paid', 'Pending', 'Partial', 'Free')),
  ADD CONSTRAINT students_status_check
    CHECK (status IN ('Active', 'Pending Approval', 'Withdrawn', 'Inactive', 'Transferred', 'Graduated'));

-- 2. Extend fee_records.status CHECK constraint to allow 'Free'
DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.fee_records'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.fee_records DROP CONSTRAINT IF EXISTS %I;', c_name);
  END LOOP;
END $$;

ALTER TABLE public.fee_records
  ADD CONSTRAINT fee_records_status_check
    CHECK (status IN ('Paid', 'Partial', 'Pending', 'Free'));

-- 3. Extend timetable_slots for Daily Period schedules + Break slots
DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.timetable_slots'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%day%'
        OR pg_get_constraintdef(oid) ILIKE '%period%'
        OR pg_get_constraintdef(oid) ILIKE '%slot_type%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.timetable_slots DROP CONSTRAINT IF EXISTS %I;', c_name);
  END LOOP;
END $$;

ALTER TABLE public.timetable_slots
  ADD COLUMN IF NOT EXISTS slot_type TEXT NOT NULL DEFAULT 'Period',
  ADD CONSTRAINT timetable_slots_day_check
    CHECK (day IN ('Daily', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')),
  ADD CONSTRAINT timetable_slots_period_check
    CHECK (period BETWEEN 1 AND 20),
  ADD CONSTRAINT timetable_slots_slot_type_check
    CHECK (slot_type IN ('Period', 'Break'));

-- 4. Add stamp_url, break_schedule, and dismissal_time to school_brandings
ALTER TABLE public.school_brandings
  ADD COLUMN IF NOT EXISTS stamp_url TEXT,
  ADD COLUMN IF NOT EXISTS break_schedule JSONB NOT NULL DEFAULT '[{"label":"Recess / Break Time","startTime":"10:15 AM","endTime":"10:30 AM"}]'::JSONB,
  ADD COLUMN IF NOT EXISTS dismissal_time TEXT NOT NULL DEFAULT '01:30 PM';

-- 5. Add dismissed_notifications to users for persistent notification bell state
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS dismissed_notifications JSONB NOT NULL DEFAULT '[]'::JSONB;
