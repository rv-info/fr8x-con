-- Ensure posts.is_published exists on databases initialized with 20261005000000_fr8x_initial_schema.sql
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE public.posts
  SET is_published = TRUE
  WHERE is_published IS NULL;
