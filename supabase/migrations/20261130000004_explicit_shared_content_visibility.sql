-- Store sharing intent explicitly. Keep published legacy rows public, while
-- preserving rows already marked as private/draft/hidden by their old status.
ALTER TABLE public.rates
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS visible_to UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS visible_to UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];

UPDATE public.rates
SET visibility = 'private'
WHERE lower(COALESCE(status, '')) IN ('draft', 'private', 'hidden', 'suspended', 'inactive', 'deleted', 'archived');

UPDATE public.posts
SET visibility = 'private'
WHERE is_published = FALSE;

DO $$ BEGIN
  ALTER TABLE public.rates ADD CONSTRAINT rates_visibility_allowed
    CHECK (visibility IN ('public', 'private', 'restricted'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.posts ADD CONSTRAINT posts_visibility_allowed
    CHECK (visibility IN ('public', 'private', 'restricted'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_rates_visible_to_gin ON public.rates USING GIN (visible_to);
CREATE INDEX IF NOT EXISTS idx_posts_visible_to_gin ON public.posts USING GIN (visible_to);

-- Blocks are private to their creator under RLS. Use a tightly scoped SECURITY
-- DEFINER predicate so shared-content policies can honor either direction
-- without exposing the block list itself to other users.
CREATE OR REPLACE FUNCTION public.shared_content_author_is_visible(p_author_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_author_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.user_blocks AS b
      WHERE (b.blocker_id = auth.uid() AND b.blocked_id::TEXT = p_author_id)
         OR (b.blocker_id::TEXT = p_author_id AND b.blocked_id = auth.uid())
    );
$$;

REVOKE ALL ON FUNCTION public.shared_content_author_is_visible(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shared_content_author_is_visible(TEXT) TO authenticated;

DROP POLICY IF EXISTS "Rates viewable by authenticated users" ON public.rates;
CREATE POLICY "Rates viewable by authenticated users"
  ON public.rates FOR SELECT
  TO authenticated
  USING (
    auth.uid() = owner_uid
    OR auth.uid() = created_by
    OR (
      visibility = 'public'
      AND lower(COALESCE(status, 'active')) IN ('active', 'published', 'approved', 'live', 'expired')
      AND public.shared_content_author_is_visible(COALESCE(owner_uid, created_by)::TEXT)
    )
    OR (
      visibility = 'restricted'
      AND auth.uid() = ANY(visible_to)
      AND lower(COALESCE(status, 'active')) IN ('active', 'published', 'approved', 'live', 'expired')
      AND public.shared_content_author_is_visible(COALESCE(owner_uid, created_by)::TEXT)
    )
  );

DROP POLICY IF EXISTS "Posts viewable by authenticated users" ON public.posts;
CREATE POLICY "Posts viewable by authenticated users"
  ON public.posts FOR SELECT
  TO authenticated
  USING (
    auth.uid() = author_uid
    OR auth.uid()::TEXT = author_id
    OR (
      COALESCE(is_published, TRUE)
      AND visibility = 'public'
      AND public.shared_content_author_is_visible(COALESCE(author_uid::TEXT, author_id))
    )
    OR (
      COALESCE(is_published, TRUE)
      AND visibility = 'restricted'
      AND auth.uid() = ANY(visible_to)
      AND public.shared_content_author_is_visible(COALESCE(author_uid::TEXT, author_id))
    )
  );

NOTIFY pgrst, 'reload schema';
