-- Keep exactly one outstanding recovery challenge per administrator mailbox.
-- Retain the newest active challenge if earlier deployments created duplicates.
WITH ranked_active_challenges AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY email ORDER BY created_at DESC, id DESC) AS position
  FROM public.godfather_recovery_challenges
  WHERE used_at IS NULL AND invalidated_at IS NULL
)
UPDATE public.godfather_recovery_challenges AS challenge
SET invalidated_at = NOW()
FROM ranked_active_challenges AS ranked
WHERE challenge.id = ranked.id
  AND ranked.position > 1;

DROP INDEX IF EXISTS public.idx_gf_recovery_email_active;

CREATE UNIQUE INDEX idx_gf_recovery_email_active
  ON public.godfather_recovery_challenges(email)
  WHERE used_at IS NULL AND invalidated_at IS NULL;
