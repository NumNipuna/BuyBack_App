ALTER TABLE public.buyback_batches
  ADD COLUMN IF NOT EXISTS farm text;
