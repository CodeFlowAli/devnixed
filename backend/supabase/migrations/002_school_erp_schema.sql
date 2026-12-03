-- ==============================================================================
-- Migration 002: Multi-School ERP Operational Tables (Strict school_id Isolation)
-- Database: Supabase PostgreSQL
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. School Branding & Settings
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_brandings (
  school_id UUID PRIMARY KEY REFERENCES public.schools(id) ON DELETE CASCADE,
  school_name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT 'Excellence in Education',
  logo_text TEXT NOT NULL DEFAULT 'SCH',
  logo_path TEXT,
  logo_url TEXT,
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  principal_name TEXT NOT NULL DEFAULT '',
  principal_signature TEXT NOT NULL DEFAULT '',
  stamp_label TEXT NOT NULL DEFAULT 'OFFICIAL SCHOOL STAMP',
  registration_no TEXT NOT NULL DEFAULT '',
  academic_session TEXT NOT NULL DEFAULT '2026–2027',
  school_timings TEXT NOT NULL DEFAULT '08:00 AM – 01:30 PM',
  working_days TEXT NOT NULL DEFAULT 'Monday – Saturday',
  passing_percentage INTEGER NOT NULL DEFAULT 40 CHECK (passing_percentage BETWEEN 1 AND 100),
  footer_note TEXT NOT NULL DEFAULT 'This is a computer-generated official school document.',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_school_brandings_updated_at ON public.school_brandings;
CREATE TRIGGER trg_school_brandings_updated_at
  BEFORE UPDATE ON public.school_brandings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 2. Subscription Invoices
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscription_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  school_name TEXT NOT NULL,
  invoice_no TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL CHECK (plan IN ('Basic', 'Standard', 'Premium', 'Custom')),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('Monthly', 'Yearly')),
  amount_pkr INTEGER NOT NULL CHECK (amount_pkr >= 0),
  billing_date DATE NOT NULL DEFAULT CURRENT_DATE,
  period_end DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Paid' CHECK (status IN ('Paid', 'Pending', 'Overdue')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sub_invoices_school ON public.subscription_invoices (school_id, billing_date DESC);

-- ------------------------------------------------------------------------------
-- 3. Academic Sessions, Classes/Sections & Subjects
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Archived', 'Upcoming')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, name)
);

CREATE INDEX IF NOT EXISTS idx_academic_sessions_school ON public.academic_sessions (school_id, status);

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  description TEXT NOT NULL DEFAULT '',
  class_teacher TEXT NOT NULL DEFAULT '',
  subjects TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  student_count INTEGER NOT NULL DEFAULT 0 CHECK (student_count >= 0),
  room TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, class_name, section)
);

CREATE INDEX IF NOT EXISTS idx_classes_school ON public.classes (school_id, class_name);

CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Core' CHECK (type IN ('Core', 'Elective', 'Lab')),
  class_name TEXT NOT NULL,
  teacher_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, code, class_name)
);

CREATE INDEX IF NOT EXISTS idx_subjects_school ON public.subjects (school_id, class_name);

-- ------------------------------------------------------------------------------
-- 4. Students, Teachers, Staff & Parents
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  admission_no TEXT NOT NULL,
  registration_no TEXT,
  name TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('Male', 'Female')),
  dob DATE,
  class_name TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  academic_session TEXT NOT NULL DEFAULT '2026–2027',
  guardian_name TEXT NOT NULL,
  guardian_relation TEXT DEFAULT 'Father',
  guardian_email TEXT,
  phone TEXT NOT NULL,
  emergency_phone TEXT,
  address TEXT DEFAULT '',
  photo_path TEXT,
  photo_url TEXT,
  previous_school TEXT,
  fee_status TEXT NOT NULL DEFAULT 'Pending' CHECK (fee_status IN ('Paid', 'Pending', 'Partial')),
  attendance_rate NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (attendance_rate BETWEEN 0 AND 100),
  admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Pending Approval', 'Withdrawn', 'Inactive')),
  history JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, admission_no)
);

CREATE INDEX IF NOT EXISTS idx_students_school_class ON public.students (school_id, class_name, section);
CREATE INDEX IF NOT EXISTS idx_students_school_name ON public.students (school_id, name);
CREATE INDEX IF NOT EXISTS idx_students_school_status ON public.students (school_id, status);

CREATE TABLE IF NOT EXISTS public.teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL,
  name TEXT NOT NULL,
  cnic TEXT,
  gender TEXT CHECK (gender IN ('Male', 'Female')),
  subject TEXT NOT NULL,
  assigned_classes TEXT NOT NULL DEFAULT '',
  qualification TEXT NOT NULL DEFAULT '',
  joining_date DATE DEFAULT CURRENT_DATE,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT DEFAULT '',
  photo_path TEXT,
  photo_url TEXT,
  salary_pkr INTEGER DEFAULT 0 CHECK (salary_pkr >= 0),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'On Leave')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_teachers_school ON public.teachers (school_id, status);
CREATE INDEX IF NOT EXISTS idx_teachers_school_email ON public.teachers (school_id, LOWER(email));

CREATE TABLE IF NOT EXISTS public.staff_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL,
  name TEXT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('Administration', 'Accounts', 'Reception', 'Library', 'Lab Support', 'Transport', 'Security')),
  designation TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT DEFAULT '',
  photo_path TEXT,
  photo_url TEXT,
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  salary_pkr INTEGER NOT NULL DEFAULT 0 CHECK (salary_pkr >= 0),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'On Leave')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_school ON public.staff_members (school_id, department);

CREATE TABLE IF NOT EXISTS public.parents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  relation TEXT NOT NULL DEFAULT 'Father',
  address TEXT NOT NULL DEFAULT '',
  photo_path TEXT,
  linked_student_ids UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, email)
);

CREATE INDEX IF NOT EXISTS idx_parents_school ON public.parents (school_id);

-- ------------------------------------------------------------------------------
-- 5. Daily Attendance (Students & Staff)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL CHECK (status IN ('Present', 'Absent', 'Late', 'Leave')),
  marked_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, student_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_student_attendance_school_date ON public.student_attendance (school_id, attendance_date DESC);

CREATE TABLE IF NOT EXISTS public.staff_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL,
  member_type TEXT NOT NULL DEFAULT 'teacher' CHECK (member_type IN ('teacher', 'staff')),
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL CHECK (status IN ('Present', 'Absent', 'Late', 'Leave')),
  marked_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, member_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_staff_attendance_school_date ON public.staff_attendance (school_id, attendance_date DESC);

-- ------------------------------------------------------------------------------
-- 6. Fees, Fee Structures, Incomes & Expenses
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fee_structures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  fee_type TEXT NOT NULL CHECK (fee_type IN (
    'Monthly Tuition', 'Admission Fee', 'Annual Charges', 'Examination Fee',
    'Computer Lab', 'Transport Fee', 'Library Fee'
  )),
  frequency TEXT NOT NULL CHECK (frequency IN ('Monthly', 'Annual', 'One-Time')),
  amount_pkr INTEGER NOT NULL CHECK (amount_pkr >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fee_structures_school ON public.fee_structures (school_id, class_name);

CREATE TABLE IF NOT EXISTS public.fee_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  receipt_no TEXT NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  month TEXT NOT NULL,
  total_fee INTEGER NOT NULL CHECK (total_fee >= 0),
  discount_pkr INTEGER NOT NULL DEFAULT 0 CHECK (discount_pkr >= 0),
  late_fine_pkr INTEGER NOT NULL DEFAULT 0 CHECK (late_fine_pkr >= 0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_amount INTEGER NOT NULL DEFAULT 0 CHECK (due_amount >= 0),
  payment_method TEXT DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'Bank Transfer', 'Online')),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Paid', 'Partial', 'Pending')),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, receipt_no)
);

CREATE INDEX IF NOT EXISTS idx_fee_records_school_student ON public.fee_records (school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_fee_records_school_status ON public.fee_records (school_id, status);

CREATE TABLE IF NOT EXISTS public.incomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  receipt_no TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Fee Income', 'Admission Income', 'Books & Uniform', 'Other Income')),
  amount_pkr INTEGER NOT NULL CHECK (amount_pkr >= 0),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  received_from TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'Bank Transfer', 'Online')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incomes_school_date ON public.incomes (school_id, date DESC);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  voucher_no TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Staff Salaries', 'Teacher Salaries', 'Utilities', 'Maintenance',
    'Lab & Supplies', 'Stationery', 'Transport & Events', 'Other'
  )),
  amount_pkr INTEGER NOT NULL CHECK (amount_pkr >= 0),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  paid_to TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Paid' CHECK (status IN ('Paid', 'Pending')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_school_date ON public.expenses (school_id, date DESC);

-- ------------------------------------------------------------------------------
-- 7. Examinations, Results, Timetable, Homework & Announcements
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  exam_type TEXT NOT NULL CHECK (exam_type IN ('Monthly Test', 'Mid-Term', 'Final Term')),
  academic_session TEXT NOT NULL DEFAULT '2026–2027',
  class_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_marks_per_subject INTEGER NOT NULL DEFAULT 100 CHECK (total_marks_per_subject > 0),
  passing_marks_per_subject INTEGER NOT NULL DEFAULT 40 CHECK (passing_marks_per_subject >= 0),
  status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (status IN ('Upcoming', 'Ongoing', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exam_schedules_school_class ON public.exam_schedules (school_id, class_name);

CREATE TABLE IF NOT EXISTS public.exam_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  exam_title TEXT NOT NULL,
  academic_session TEXT DEFAULT '2026–2027',
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  absent BOOLEAN NOT NULL DEFAULT FALSE,
  marks JSONB NOT NULL DEFAULT '{"Mathematics":0,"English":0,"Science":0,"Computer":0,"Urdu":0}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, exam_title, student_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_results_school_student ON public.exam_results (school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_exam_results_school_class ON public.exam_results (school_id, class_name);

CREATE TABLE IF NOT EXISTS public.timetable_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  day TEXT NOT NULL CHECK (day IN ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')),
  period INTEGER NOT NULL CHECK (period BETWEEN 1 AND 12),
  time_range TEXT NOT NULL,
  subject TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  room TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_timetable_school_class ON public.timetable_slots (school_id, class_name, day);

CREATE TABLE IF NOT EXISTS public.homework_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  class_name TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  description TEXT NOT NULL DEFAULT '',
  due_date DATE NOT NULL,
  assigned_by TEXT NOT NULL,
  assigned_by_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_homework_school_class ON public.homework_assignments (school_id, class_name);

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'Everyone' CHECK (audience IN ('Everyone', 'Teachers Only', 'Administration', 'Parents & Students')),
  priority TEXT NOT NULL DEFAULT 'Normal' CHECK (priority IN ('Normal', 'Important', 'Urgent')),
  channel TEXT DEFAULT 'Notice Board' CHECK (channel IN ('Notice Board', 'Notice + Email', 'Notice + SMS / WhatsApp')),
  author_name TEXT NOT NULL,
  published_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days')::DATE,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_announcements_school ON public.announcements (school_id, pinned DESC, published_date DESC);

-- Apply updated_at triggers & RLS across all ERP tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'subscription_invoices','academic_sessions','classes','subjects',
    'students','teachers','staff_members','parents','student_attendance',
    'staff_attendance','fee_structures','fee_records','incomes','expenses',
    'exam_schedules','exam_results','timetable_slots','homework_assignments','announcements'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', tbl, tbl);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
  ALTER TABLE public.school_brandings ENABLE ROW LEVEL SECURITY;
END $$;
