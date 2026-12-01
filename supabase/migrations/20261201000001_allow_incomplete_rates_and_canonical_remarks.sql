-- Rates are often saved while a quote is still being completed. Preserve the
-- entered values and allow unknown fields to remain NULL instead of inventing
-- placeholder ports, dates, carriers, or remarks.
ALTER TABLE public.rates
  ADD COLUMN IF NOT EXISTS rate20_type TEXT,
  ADD COLUMN IF NOT EXISTS rate40_type TEXT,
  ADD COLUMN IF NOT EXISTS routing TEXT,
  ADD COLUMN IF NOT EXISTS remarks TEXT;

ALTER TABLE public.rates
  ALTER COLUMN sp DROP NOT NULL,
  ALTER COLUMN line DROP NOT NULL,
  ALTER COLUMN por DROP NOT NULL,
  ALTER COLUMN pol DROP NOT NULL,
  ALTER COLUMN pod DROP NOT NULL,
  ALTER COLUMN fpod DROP NOT NULL,
  ALTER COLUMN validity DROP NOT NULL,
  ALTER COLUMN rate20 DROP NOT NULL,
  ALTER COLUMN rate20 DROP DEFAULT,
  ALTER COLUMN rate40 DROP NOT NULL,
  ALTER COLUMN rate40 DROP DEFAULT,
  ALTER COLUMN rate40hc DROP NOT NULL,
  ALTER COLUMN rate40hc DROP DEFAULT,
  ALTER COLUMN type DROP DEFAULT,
  ALTER COLUMN ft DROP DEFAULT;

NOTIFY pgrst, 'reload schema';
