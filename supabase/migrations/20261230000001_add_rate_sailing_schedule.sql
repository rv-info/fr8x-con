-- Optional carrier sailing or departure schedule text for freight rate records.
-- Existing rows remain valid and retain their current validity dates unchanged.
ALTER TABLE public.rates
  ADD COLUMN IF NOT EXISTS sailing TEXT;
