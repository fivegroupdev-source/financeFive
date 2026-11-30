ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS status_detail text,
  ADD COLUMN IF NOT EXISTS failure_reason text;