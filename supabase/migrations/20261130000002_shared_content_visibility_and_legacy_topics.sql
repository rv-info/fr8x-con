-- Keep community posts readable to signed-in members and retain topic labels
-- for records written before the Nexus topic query was tag-scoped.
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS title TEXT;

UPDATE public.posts
SET is_published = TRUE
WHERE is_published IS NULL;

UPDATE public.posts
SET tags = CASE
      WHEN 'topic' = ANY(COALESCE(tags, ARRAY[]::TEXT[])) THEN COALESCE(tags, ARRAY[]::TEXT[])
      ELSE array_append(COALESCE(tags, ARRAY[]::TEXT[]), 'topic')
    END,
    title = COALESCE(NULLIF(title, ''), NULLIF(split_part(content, E'\n', 1), ''))
WHERE (id LIKE 'top-%' OR id LIKE 'topic-%')
  AND (title IS NULL OR title = '' OR NOT ('topic' = ANY(COALESCE(tags, ARRAY[]::TEXT[]))));

CREATE INDEX IF NOT EXISTS idx_posts_tags_gin ON public.posts USING GIN (tags);

DROP POLICY IF EXISTS "Posts viewable by authenticated users" ON public.posts;
CREATE POLICY "Posts viewable by authenticated users"
  ON public.posts FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Rates viewable by authenticated users" ON public.rates;
CREATE POLICY "Rates viewable by authenticated users"
  ON public.rates FOR SELECT
  TO authenticated
  USING (
    status IS NULL
    OR status IN ('active', 'published', 'approved', 'live', 'expired')
    OR auth.uid() = owner_uid
    OR auth.uid() = created_by
  );

NOTIFY pgrst, 'reload schema';
