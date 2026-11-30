CREATE TABLE IF NOT EXISTS public.mercadopago_webhook_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text,
  data_id text,
  error_type text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mercadopago_webhook_errors ENABLE ROW LEVEL SECURITY;