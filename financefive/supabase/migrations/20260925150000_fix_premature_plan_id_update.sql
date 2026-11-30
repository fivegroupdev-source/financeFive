-- Bug encontrado 25/09, testando em produção: clicar em "Assinar Família"
-- (ou trocar de plano) e sair sem pagar deixava a conta marcada como se já
-- tivesse trocado de plano. O botão passava a mostrar "Renovar Família" em
-- vez de continuar mostrando "Assinar Família" — mesmo sem nenhuma cobrança
-- confirmada.
--
-- Causa: create-asaas-checkout/index.ts e register-paid-checkout-asaas/
-- index.ts atualizavam subscriptions.plan_id/price assim que o checkout era
-- CRIADO, não quando o pagamento era CONFIRMADO. Isso já foi removido dos
-- dois arquivos (Edge Functions). Esta migration fecha o outro lado: agora
-- é process_payment_confirmed que decide e grava o plano — no único momento
-- em que isso é seguro, que é quando o pagamento chega confirmado de
-- verdade pelo webhook.
--
-- Como ela sabe pra qual plano é o pagamento: a linha "pending" em
-- payment_transactions (criada na hora do checkout, com o plan_id
-- correto) é encontrada pelo checkout_session — isso já acontecia antes,
-- só que depois de decidir o período/preço. Agora a busca acontece antes,
-- e o plan_id encontrado ali (quando existe) passa a valer no lugar do que
-- já estava em subscriptions. Renovação automática sem checkout
-- (p_checkout_session nulo — cobrança recorrente que o próprio Asaas
-- dispara sozinho no ciclo seguinte) continua usando o plano que já
-- estava na assinatura, sem trocar nada.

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
  v_checkout_plan_id uuid;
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

  -- 1.1. Acha a transação pending vinculada a este checkout (se veio de
  --      um checkout) e, com ela, o plano que essa cobrança específica é
  --      de verdade. Precisa vir ANTES de decidir período/preço (passo 2)
  --      — é essa linha, não o que já está em subscriptions, que sabe pra
  --      qual plano é este pagamento.
  IF p_checkout_session IS NOT NULL THEN
    SELECT id, plan_id INTO v_pending_tx_id, v_checkout_plan_id
    FROM payment_transactions
    WHERE provider_transaction_id = p_checkout_session
      AND provider = 'asaas'
    FOR UPDATE;
  END IF;

  IF v_checkout_plan_id IS NOT NULL THEN
    v_plan_id := v_checkout_plan_id;
  END IF;

  -- 2. Period e preço do plano que vale a partir de agora (o do checkout,
  --    se veio de um; senão o que já estava na assinatura — caso de
  --    renovação automática sem checkout).
  SELECT p.period, p.price INTO v_plan_period, v_amount
  FROM plans p
  WHERE p.id = v_plan_id;

  v_interval := CASE v_plan_period
    WHEN 'monthly'   THEN interval '1 month'
    WHEN 'quarterly' THEN interval '3 months'
    WHEN 'yearly'    THEN interval '1 year'
  END;

  -- 3. Três casos (igual antes) — agora também gravando plan_id/price
  --    corretos no exato momento em que o pagamento confirma, nunca antes.
  --    - pending             -> primeira ativação
  --    - canceled / past_due -> reativação (período novo a partir de agora)
  --    - qualquer outro (active) -> renovação de verdade, estende a partir
  --      do period_end anterior
  IF v_current_status IN ('pending', 'canceled', 'past_due') THEN
    UPDATE subscriptions
    SET status = 'active',
        plan_id = v_plan_id,
        price = v_amount,
        current_period_start = now(),
        current_period_end = now() + v_interval,
        last_payment_at = p_paid_at,
        canceled_at = NULL,
        updated_at = now()
    WHERE id = v_subscription_id;
  ELSE
    UPDATE subscriptions
    SET plan_id = v_plan_id,
        price = v_amount,
        current_period_start = current_period_end,
        current_period_end = current_period_end + v_interval,
        last_payment_at = p_paid_at,
        updated_at = now()
    WHERE id = v_subscription_id;
  END IF;

  -- 4. Registra a transação. v_pending_tx_id já foi encontrado no passo
  --    1.1 (não busca de novo). Sem linha pra herdar (renovação
  --    automática, sem checkout associado), insere uma linha nova.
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
