-- Keep general auctions discoverable to signed-in members while restricting
-- invitation-only auction details to the creator and invited user accounts.
ALTER TABLE public.auctions
  ADD COLUMN IF NOT EXISTS selected_bidders JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS blocked_bidders JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS rules JSONB NOT NULL DEFAULT '{}'::jsonb;

DROP POLICY IF EXISTS "Auctions viewable by authenticated users" ON public.auctions;
CREATE POLICY "Auctions viewable by creator, invitees, and general bidders"
  ON public.auctions FOR SELECT
  TO authenticated
  USING (
    auth.uid() = creator_uid
    OR (
      COALESCE(is_published, false)
      AND lower(COALESCE(payment_status, '')) IN ('paid', 'waived_promotional')
      AND (
        lower(COALESCE(auction_type, '')) = 'general bidding'
        OR COALESCE(selected_bidders, '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('id', auth.uid()::text))
        OR COALESCE(selected_bidders, '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('uid', auth.uid()::text))
        OR COALESCE(selected_bidders, '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('userId', auth.uid()::text))
        OR COALESCE(selected_bidders, '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('user_id', auth.uid()::text))
      )
    )
  );
