CREATE TABLE IF NOT EXISTS public.mercadopago_authorized_payment_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  authorized_payment_id text NOT NULL UNIQUE,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mercadopago_authorized_payment_queue ENABLE ROW LEVEL SECURITY;