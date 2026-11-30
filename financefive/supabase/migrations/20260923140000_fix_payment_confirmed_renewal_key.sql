-- Corrige a chave usada pra identificar cada cobrança confirmada.
--
-- Problema: process_payment_confirmed usava o checkoutSession (do checkout
-- que criou a assinatura, acontece uma vez só) como chave de idempotência e
-- como identificador da linha de payment_transactions a atualizar. Isso
-- funciona pra primeira cobrança, mas cada renovação mensal gera uma
-- cobrança nova (payment.id próprio) — não é garantido (nem documentado
-- pelo Asaas) que o checkoutSession continue presente ou seja reutilizável
-- nessas cobranças seguintes. Na prática isso arriscava a renovação nunca
-- ser processada, ou ser descartada por engano pela guarda de idempotência
-- (achando que era reentrega da primeira cobrança).
--
-- Correção: usa payment.id (único por cobrança, sempre presente) como a
-- chave de verdade. checkout_session vira parâmetro opcional, só usado pra
-- encontrar e "herdar" a linha de payment_transactions pré-criada no
-- checkout inicial (primeira cobrança). Sem essa linha pra herdar
-- (renovação), insere uma linha nova — a tabela payment_transactions passa
-- a ter, de fato, uma linha por cobrança, não uma por checkout.

DROP FUNCTION IF EXISTS public.process_payment_confirmed(text, text, timestamptz);

CREATE OR REPLACE FUNCTION public.process_payment_confirmed(
  p_provider_subscription_id text,
  p_provider_payment_id text,
  p_checkout_session text,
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
  v_plan_id uuid;
  v_user_id uuid;
  v_amount numeric;
  v_plan_period text;
  v_interval interval;
  v_pending_tx_id uuid;
BEGIN
  -- 0. Idempotência: essa cobrança específica (payment.id) já foi
  --    processada? Reentrega do mesmo evento não repete nada.
  IF EXISTS (
    SELECT 1 FROM payment_transactions
    WHERE provider_transaction_id = p_provider_payment_id
      AND provider = 'asaas'
      AND status = 'approved'
  ) THEN
    RETURN;
  END IF;

  -- 1. Trava a linha da assinatura (evita duas execuções concorrentes)
  SELECT id, status, plan_id, user_id
    INTO v_subscription_id, v_current_status, v_plan_id, v_user_id
  FROM subscriptions
  WHERE provider_subscription_id = p_provider_subscription_id
  FOR UPDATE;

  IF v_subscription_id IS NULL THEN
    RAISE EXCEPTION 'subscription não encontrada para provider_subscription_id %', p_provider_subscription_id;
  END IF;

  -- 2. Period do plano dessa assinatura
  SELECT p.period INTO v_plan_period
  FROM plans p
  WHERE p.id = v_plan_id;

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

  SELECT price INTO v_amount FROM subscriptions WHERE id = v_subscription_id;

  -- 4. Registra a transação. Se veio de um checkout (existe uma linha
  --    pending pré-criada, achada pelo checkout_session), atualiza essa
  --    linha e ela passa a ser identificada pelo payment.id dali em diante.
  --    Sem linha pra herdar (renovação, sem checkout associado), insere uma
  --    linha nova pra essa cobrança.
  IF p_checkout_session IS NOT NULL THEN
    SELECT id INTO v_pending_tx_id
    FROM payment_transactions
    WHERE provider_transaction_id = p_checkout_session
      AND provider = 'asaas'
    FOR UPDATE;
  END IF;

  IF v_pending_tx_id IS NOT NULL THEN
    UPDATE payment_transactions
    SET status = 'approved',
        paid_at = p_paid_at,
        subscription_id = v_subscription_id,
        provider_transaction_id = p_provider_payment_id
    WHERE id = v_pending_tx_id;
  ELSE
    INSERT INTO payment_transactions (
      user_id, subscription_id, plan_id, amount, status,
      provider, provider_transaction_id, paid_at
    ) VALUES (
      v_user_id, v_subscription_id, v_plan_id, v_amount, 'approved',
      'asaas', p_provider_payment_id, p_paid_at
    )
    ON CONFLICT (provider_transaction_id) DO NOTHING;
  END IF;
END;
$$;
