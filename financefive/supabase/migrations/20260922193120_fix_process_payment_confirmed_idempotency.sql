CREATE OR REPLACE FUNCTION public.process_payment_confirmed(
  p_provider_subscription_id text,
  p_provider_transaction_id text,
  p_paid_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subscription_id uuid;
  v_current_status text;
  v_plan_period text;
  v_interval interval;
BEGIN
  -- 0. Idempotência: se essa cobrança já foi processada (webhook reentregue),
  --    não faz nada — nem repete a extensão do período.
  IF EXISTS (
    SELECT 1 FROM payment_transactions
    WHERE provider_transaction_id = p_provider_transaction_id
      AND provider = 'asaas'
      AND status = 'approved'
  ) THEN
    RETURN;
  END IF;

  -- 1. Trava a linha da assinatura (evita duas execuções concorrentes
  --    se o Asaas reenviar o mesmo evento em paralelo)
  SELECT id, status INTO v_subscription_id, v_current_status
  FROM subscriptions
  WHERE provider_subscription_id = p_provider_subscription_id
  FOR UPDATE;

  IF v_subscription_id IS NULL THEN
    RAISE EXCEPTION 'subscription não encontrada para provider_subscription_id %', p_provider_subscription_id;
  END IF;

  -- 2. Busca o period do plano dessa assinatura e traduz pro tipo interval
  SELECT p.period INTO v_plan_period
  FROM subscriptions s
  JOIN plans p ON p.id = s.plan_id
  WHERE s.id = v_subscription_id;

  v_interval := CASE v_plan_period
    WHEN 'monthly'   THEN interval '1 month'
    WHEN 'quarterly' THEN interval '3 months'
    WHEN 'yearly'    THEN interval '1 year'
  END;

  -- 3. Primeira cobrança (pending -> active) ou renovação (active -> active)
  IF v_current_status = 'pending' THEN
    UPDATE subscriptions
    SET status = 'active',
        current_period_start = now(),
        current_period_end = now() + v_interval,
        last_payment_at = p_paid_at,
        updated_at = now()
    WHERE id = v_subscription_id;
  ELSE
    UPDATE subscriptions
    SET current_period_start = current_period_end,
        current_period_end = current_period_end + v_interval,
        last_payment_at = p_paid_at,
        updated_at = now()
    WHERE id = v_subscription_id;
  END IF;

  -- 4. Marca a transação (criada como 'pending' no checkout) como aprovada
  --    e vincula à assinatura (FK que existia mas não era preenchida)
  UPDATE payment_transactions
  SET status = 'approved',
      paid_at = p_paid_at,
      subscription_id = v_subscription_id
  WHERE provider_transaction_id = p_provider_transaction_id
    AND provider = 'asaas';
END;
$$;
