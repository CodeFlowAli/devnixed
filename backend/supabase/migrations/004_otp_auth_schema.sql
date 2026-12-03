-- ==============================================================================
-- Migration 004: 6-Digit Email OTP Authentication & Recovery Schema
-- Database: Supabase PostgreSQL (Accessed exclusively via backend Service Role)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.auth_otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register_verify', 'login_otp', 'password_reset')),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  ip_address TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_otp_lookup
  ON public.auth_otp_codes (LOWER(email), purpose, created_at DESC)
  WHERE consumed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_auth_otp_expires
  ON public.auth_otp_codes (expires_at);

ALTER TABLE public.auth_otp_codes ENABLE ROW LEVEL SECURITY;
