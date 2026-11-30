ALTER TABLE public.chat_conversation_members
  ADD COLUMN IF NOT EXISTS cleared_at TIMESTAMPTZ;
