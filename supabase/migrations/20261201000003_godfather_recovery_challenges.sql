-- =============================================================================
-- Migration: 20261201000003_godfather_recovery_challenges.sql
-- Purpose:
--   Persistent, server-only hashed OTP recovery challenges for Godfather
--   administrator password recovery across stateless Workers.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.godfather_recovery_challenges (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email           TEXT        NOT NULL,
  otp_salt        TEXT        NOT NULL,
  otp_hash        TEXT        NOT NULL,
  attempts        INT         NOT NULL DEFAULT 0,
  max_attempts    INT         NOT NULL DEFAULT 5,
  expires_at      TIMESTAMPTZ NOT NULL,
  used_at         TIMESTAMPTZ,
  invalidated_at  TIMESTAMPTZ,
  correlation_id  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gf_recovery_email_active
  ON public.godfather_recovery_challenges(email, created_at DESC)
  WHERE used_at IS NULL AND invalidated_at IS NULL;

ALTER TABLE public.godfather_recovery_challenges ENABLE ROW LEVEL SECURITY;

-- Service role only; no browser/authenticated direct access
DROP POLICY IF EXISTS "Service role manages godfather recovery challenges" ON public.godfather_recovery_challenges;
CREATE POLICY "Service role manages godfather recovery challenges"
  ON public.godfather_recovery_challenges FOR ALL
  TO service_role
  USING (TRUE)
  WITH CHECK (TRUE);

NOTIFY pgrst, 'reload schema';
