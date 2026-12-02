CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  campaign JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ad_campaigns_public_idx
  ON public.ad_campaigns (status, payment_status, created_at DESC)
  WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS ad_campaigns_owner_idx
  ON public.ad_campaigns (owner_uid, created_at DESC)
  WHERE is_deleted = FALSE;

ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view live ad campaigns" ON public.ad_campaigns;
CREATE POLICY "Public can view live ad campaigns"
  ON public.ad_campaigns FOR SELECT TO authenticated
  USING (
    is_deleted = FALSE AND (
      owner_uid = auth.uid()::text OR
      (status = 'active' AND payment_status IN ('paid', 'waived_promotional'))
    )
  );
DROP POLICY IF EXISTS "Owners can submit ad campaigns" ON public.ad_campaigns;
CREATE POLICY "Owners can submit ad campaigns"
  ON public.ad_campaigns FOR INSERT TO authenticated
  WITH CHECK (owner_uid = auth.uid()::text AND status IN ('submitted', 'pending_godfather_approval') AND payment_status IN ('unpaid', 'pending_verification'));
DROP POLICY IF EXISTS "Owners can edit pending ad campaigns" ON public.ad_campaigns;
CREATE POLICY "Owners can edit pending ad campaigns"
  ON public.ad_campaigns FOR UPDATE TO authenticated
  USING (owner_uid = auth.uid()::text AND status IN ('submitted', 'pending_godfather_approval'))
  WITH CHECK (
    owner_uid = auth.uid()::text
    AND status IN ('submitted', 'pending_godfather_approval')
    AND payment_status IN ('unpaid', 'pending_verification')
  );

CREATE TABLE IF NOT EXISTS public.ad_campaign_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id TEXT NOT NULL,
  admin_id TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ad_campaign_audit_created_idx
  ON public.ad_campaign_audit_logs (created_at DESC);
ALTER TABLE public.ad_campaign_audit_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.ad_campaigns TO authenticated;
GRANT SELECT, INSERT ON public.ad_campaign_audit_logs TO service_role;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'ad_campaigns') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.ad_campaigns;
    END IF;
  END IF;
END $$;
