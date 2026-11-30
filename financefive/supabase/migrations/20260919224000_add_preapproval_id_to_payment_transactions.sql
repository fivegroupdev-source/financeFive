ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS preapproval_id text;