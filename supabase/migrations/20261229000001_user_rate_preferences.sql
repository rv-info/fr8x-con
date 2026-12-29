-- User-scoped rate bookmarks, favorites, and custom tags (per authenticated user & rate record).
-- Ready to apply to Supabase PostgreSQL when cross-device sync is enabled.
CREATE TABLE IF NOT EXISTS public.user_rate_preferences (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rate_id TEXT NOT NULL CHECK (char_length(trim(rate_id)) > 0 AND char_length(rate_id) <= 128),
  is_saved BOOLEAN NOT NULL DEFAULT FALSE,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[] CHECK (coalesce(array_length(tags, 1), 0) <= 20),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, rate_id)
);

CREATE INDEX IF NOT EXISTS idx_user_rate_preferences_user_saved
  ON public.user_rate_preferences (user_id)
  WHERE is_saved = TRUE;

CREATE INDEX IF NOT EXISTS idx_user_rate_preferences_user_favorite
  ON public.user_rate_preferences (user_id)
  WHERE is_favorite = TRUE;

ALTER TABLE public.user_rate_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own rate preferences" ON public.user_rate_preferences;
CREATE POLICY "Users can view own rate preferences"
  ON public.user_rate_preferences
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own rate preferences" ON public.user_rate_preferences;
CREATE POLICY "Users can insert own rate preferences"
  ON public.user_rate_preferences
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own rate preferences" ON public.user_rate_preferences;
CREATE POLICY "Users can update own rate preferences"
  ON public.user_rate_preferences
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own rate preferences" ON public.user_rate_preferences;
CREATE POLICY "Users can delete own rate preferences"
  ON public.user_rate_preferences
  FOR DELETE
  USING (auth.uid() = user_id);

REVOKE ALL ON public.user_rate_preferences FROM anon, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_rate_preferences TO authenticated;
GRANT ALL ON public.user_rate_preferences TO service_role;
