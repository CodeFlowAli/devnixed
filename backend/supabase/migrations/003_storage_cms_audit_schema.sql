-- ==============================================================================
-- Migration 003: Supabase Storage Metadata, Audit Logging, Website CMS & Backups
-- Database: Supabase PostgreSQL
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Stored Files Metadata (Actual binary objects live in private Supabase Storage)
--    Folder convention: school/{school_id}/{category}/{uuid}-{safe_filename}
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stored_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN (
    'students', 'teachers', 'staff', 'parents', 'logos',
    'documents', 'certificates', 'reports', 'company'
  )),
  bucket_name TEXT NOT NULL DEFAULT 'devnixedu-private',
  storage_path TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  entity_type TEXT,
  entity_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stored_files_school ON public.stored_files (school_id, category);
CREATE INDEX IF NOT EXISTS idx_stored_files_entity ON public.stored_files (entity_type, entity_id);

-- ------------------------------------------------------------------------------
-- 2. Centralized Security & Operational Audit Logs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  target_entity TEXT,
  target_id TEXT,
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_school_time ON public.audit_logs (school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs (actor_user_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 3. Website CMS: Demo Enquiries, Client Video Reviews, Blog Posts, Company Hub
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  school_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  students_range TEXT NOT NULL DEFAULT '250–500',
  preferred_date TEXT,
  features TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Demo Scheduled', 'Converted', 'Closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_demo_enquiries_status ON public.demo_enquiries (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.client_video_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order INTEGER NOT NULL DEFAULT 0,
  school_name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  client_name TEXT NOT NULL,
  client_role TEXT NOT NULL DEFAULT '',
  students_meta TEXT NOT NULL DEFAULT '',
  duration TEXT NOT NULL DEFAULT '01:30',
  duration_seconds INTEGER NOT NULL DEFAULT 90,
  thumbnail TEXT NOT NULL DEFAULT '',
  thumbnail_alt TEXT NOT NULL DEFAULT '',
  review TEXT NOT NULL,
  video_url TEXT,
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  published BOOLEAN NOT NULL DEFAULT TRUE,
  video_captions JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  number TEXT NOT NULL DEFAULT '01',
  category TEXT NOT NULL CHECK (category IN (
    'School Administration', 'Fee Management', 'Attendance & Academics', 'Multi-School SaaS'
  )),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  read_time TEXT NOT NULL DEFAULT '5 min read',
  published_date TEXT NOT NULL DEFAULT '',
  iso_date DATE NOT NULL DEFAULT CURRENT_DATE,
  author TEXT NOT NULL DEFAULT 'DevNixEdu Editorial',
  author_role TEXT NOT NULL DEFAULT 'EdTech Strategy Team',
  cover_image TEXT NOT NULL DEFAULT '',
  cover_alt TEXT NOT NULL DEFAULT '',
  key_takeaways TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  sections JSONB NOT NULL DEFAULT '[]'::JSONB,
  status TEXT NOT NULL DEFAULT 'Published' CHECK (status IN ('Published', 'Draft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.company_profile (
  id TEXT PRIMARY KEY DEFAULT 'devnix-pro',
  profile_data JSONB NOT NULL,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.backup_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  records_count INTEGER NOT NULL DEFAULT 0,
  size_kb INTEGER NOT NULL DEFAULT 0,
  storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Apply triggers & RLS
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'stored_files', 'demo_enquiries', 'client_video_reviews', 'blog_posts', 'company_profile'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', tbl, tbl);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
  ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.backup_snapshots ENABLE ROW LEVEL SECURITY;
END $$;

-- ------------------------------------------------------------------------------
-- 4. Private Supabase Storage Bucket Setup (Idempotent)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'devnixedu-private',
  'devnixedu-private',
  FALSE,
  10485760,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/csv'
  ]
)
ON CONFLICT (id) DO NOTHING;
