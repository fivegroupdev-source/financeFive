ALTER TABLE public.mercadopago_authorized_payment_queue
  ADD COLUMN IF NOT EXISTS preapproval_id text;