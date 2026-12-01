-- =============================================================================
-- Migration: 20261201000002_nexus_auctions_jobs_persistence_fix.sql
-- Purpose:
--   1. Align posts, reviews, cases, auctions, auction_bids, jobs, and
--      job_applications schemas with backend APIs and partial-save support.
--   2. Add missing columns (auction_bids.charges, notes, grand_total_usd;
--      jobs.posted_by_uid; reviews.company_name, location, metadata;
--      posts.visibility, visible_to, is_published, title).
--   3. Create public.job_applications with FK + RLS so applications persist
--      in Supabase PostgreSQL instead of browser localStorage.
--   4. Reload PostgREST schema cache.
-- =============================================================================

-- 1. POSTS (Nexus Topics & Feed)
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS visible_to UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];

ALTER TABLE public.posts
  ALTER COLUMN content SET DEFAULT '';

DO $$ BEGIN
  ALTER TABLE public.posts ADD CONSTRAINT posts_visibility_allowed
    CHECK (visibility IN ('public', 'private', 'restricted'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_posts_tags_gin ON public.posts USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_posts_visible_to_gin ON public.posts USING GIN (visible_to);

-- 2. REVIEWS (Nexus Company Reviews)
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS company_name TEXT,
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reviews viewable by authenticated users" ON public.reviews;
CREATE POLICY "Reviews viewable by authenticated users"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Authenticated users can insert reviews" ON public.reviews;
CREATE POLICY "Authenticated users can insert reviews"
  ON public.reviews FOR INSERT
  TO authenticated
  WITH CHECK (reviewer_id IS NULL OR reviewer_id = auth.uid()::text);

DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
CREATE POLICY "Users can update own reviews"
  ON public.reviews FOR UPDATE
  TO authenticated
  USING (reviewer_id = auth.uid()::text)
  WITH CHECK (reviewer_id = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;
CREATE POLICY "Users can delete own reviews"
  ON public.reviews FOR DELETE
  TO authenticated
  USING (reviewer_id = auth.uid()::text);

-- 3. CASES (Nexus Compliance / Blacklist & Support Cases)
ALTER TABLE public.cases
  ALTER COLUMN title SET DEFAULT 'Compliance & Trade Case';

ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cases viewable by owner or verified" ON public.cases;
CREATE POLICY "Cases viewable by owner or verified"
  ON public.cases FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()::text
    OR lower(COALESCE(status, '')) IN ('verified_blacklisted', 'published')
  );

DROP POLICY IF EXISTS "Authenticated users can insert cases" ON public.cases;
CREATE POLICY "Authenticated users can insert cases"
  ON public.cases FOR INSERT
  TO authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid()::text);

DROP POLICY IF EXISTS "Users can update own cases" ON public.cases;
CREATE POLICY "Users can update own cases"
  ON public.cases FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own cases" ON public.cases;
CREATE POLICY "Users can delete own cases"
  ON public.cases FOR DELETE
  TO authenticated
  USING (user_id = auth.uid()::text);

-- 4. AUCTIONS & AUCTION BIDS
ALTER TABLE public.auctions
  ADD COLUMN IF NOT EXISTS selected_bidders JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS blocked_bidders JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS rules JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.auctions
  ALTER COLUMN title SET DEFAULT 'Draft Reverse Auction';

ALTER TABLE public.auction_bids
  ADD COLUMN IF NOT EXISTS grand_total_usd NUMERIC,
  ADD COLUMN IF NOT EXISTS charges JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS notes TEXT;

ALTER TABLE public.auction_bids ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Bids viewable by bidder or auction creator" ON public.auction_bids;
CREATE POLICY "Bids viewable by bidder or auction creator"
  ON public.auction_bids FOR SELECT
  TO authenticated
  USING (
    auth.uid() = bidder_uid
    OR EXISTS (
      SELECT 1 FROM public.auctions a
      WHERE a.id = auction_bids.auction_id
        AND a.creator_uid = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Authenticated users can submit bids" ON public.auction_bids;
CREATE POLICY "Authenticated users can submit bids"
  ON public.auction_bids FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = bidder_uid);

-- 5. JOBS & JOB APPLICATIONS
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS posted_by_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.jobs
  ALTER COLUMN title SET DEFAULT 'Logistics Opportunity';

ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Jobs viewable by authenticated users" ON public.jobs;
CREATE POLICY "Jobs viewable by authenticated users"
  ON public.jobs FOR SELECT
  TO authenticated
  USING (
    status IS NULL
    OR lower(status) <> 'deleted'
    OR posted_by_uid = auth.uid()
  );

DROP POLICY IF EXISTS "Authenticated users can insert jobs" ON public.jobs;
CREATE POLICY "Authenticated users can insert jobs"
  ON public.jobs FOR INSERT
  TO authenticated
  WITH CHECK (posted_by_uid IS NULL OR posted_by_uid = auth.uid());

DROP POLICY IF EXISTS "Owners can update own jobs" ON public.jobs;
CREATE POLICY "Owners can update own jobs"
  ON public.jobs FOR UPDATE
  TO authenticated
  USING (posted_by_uid = auth.uid())
  WITH CHECK (posted_by_uid = auth.uid());

DROP POLICY IF EXISTS "Owners can delete own jobs" ON public.jobs;
CREATE POLICY "Owners can delete own jobs"
  ON public.jobs FOR DELETE
  TO authenticated
  USING (posted_by_uid = auth.uid());

CREATE TABLE IF NOT EXISTS public.job_applications (
  id              TEXT        PRIMARY KEY,
  job_id          TEXT        NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  applicant_uid   UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  candidate_name  TEXT,
  candidate_email TEXT,
  candidate_phone TEXT,
  experience      TEXT,
  "current_role"  TEXT,
  resume_url      TEXT,
  cover_note      TEXT,
  status          TEXT        NOT NULL DEFAULT 'Under Review',
  applied_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_applications_job_id ON public.job_applications(job_id);
CREATE INDEX IF NOT EXISTS idx_job_applications_applicant_uid ON public.job_applications(applicant_uid);

DROP TRIGGER IF EXISTS set_job_applications_updated_at ON public.job_applications;
CREATE TRIGGER set_job_applications_updated_at
  BEFORE UPDATE ON public.job_applications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Job applications viewable by applicant or job owner" ON public.job_applications;
CREATE POLICY "Job applications viewable by applicant or job owner"
  ON public.job_applications FOR SELECT
  TO authenticated
  USING (
    auth.uid() = applicant_uid
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = job_applications.job_id
        AND j.posted_by_uid = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Authenticated users can submit job applications" ON public.job_applications;
CREATE POLICY "Authenticated users can submit job applications"
  ON public.job_applications FOR INSERT
  TO authenticated
  WITH CHECK (applicant_uid IS NULL OR auth.uid() = applicant_uid);

DROP POLICY IF EXISTS "Job owners can update application status" ON public.job_applications;
CREATE POLICY "Job owners can update application status"
  ON public.job_applications FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = job_applications.job_id
        AND j.posted_by_uid = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = job_applications.job_id
        AND j.posted_by_uid = auth.uid()
    )
  );

-- 6. USER_BLOCKS (Ensure block-lookup table exists for shared content filtering)
CREATE TABLE IF NOT EXISTS public.user_blocks (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id  UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id  UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_user_blocks_no_self CHECK (blocker_id <> blocked_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_blocks_pair_unique ON public.user_blocks(blocker_id, blocked_id);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own blocks" ON public.user_blocks;
CREATE POLICY "Users can view own blocks"
  ON public.user_blocks FOR SELECT
  TO authenticated
  USING (auth.uid() = blocker_id OR auth.uid() = blocked_id);

NOTIFY pgrst, 'reload schema';
