-- Corrige o caso de re-assinar depois de ter cancelado (ou depois de uma
-- cobrança recusada).
--
-- Problema (achado na auditoria de pagamentos de 22/09, código revisado em
-- 23/09 antes de aplicar o fix): process_payment_confirmed só tinha dois
-- branches — status = 'pending' (primeira ativação, período novo a partir
-- de agora) e um ELSE genérico tratado como "renovação" (período estendido
-- a partir do current_period_end anterior). O ELSE não distinguia uma
-- renovação de verdade (assinatura já 'active', mesmo ciclo) de alguém que
-- tinha cancelado (status = 'canceled') e voltou a assinar pelo botão
-- "Renovar" do Perfil. Duas consequências:
--
--   1. status nunca voltava pra 'active' — ficava 'canceled' pra sempre,
--      mesmo com o pagamento confirmado e uma provider_subscription_id nova
--      já vinculada pelo PAYMENT_CREATED.
--   2. Pior: o período era estendido a partir do current_period_end ANTIGO
--      (de antes do cancelamento). Se a pessoa recadastrou depois que esse
--      período antigo já tinha vencido, current_period_end + 1 intervalo
--      podia cair no passado — a pessoa paga, mas isCanceledButWithinPeriod
--      e isSubscriptionActive dão os dois falso, e ela fica sem acesso
--      mesmo tendo pago.
--
-- Correção: status = 'canceled' (ou 'past_due' — mesma lacuna vale pra quem
-- teve uma cobrança recusada e depois pagou de novo, ver migration da
-- process_payment_failed) agora entra no mesmo branch que 'pending' —
-- reativação "do zero" (período novo a partir de agora, não do período
-- antigo), com canceled_at limpo. O branch de extensão a partir do
-- current_period_end anterior fica reservado só pra renovação de verdade
-- (assinatura já 'active').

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

  -- 3. Três casos:
  --    - pending             -> primeira ativação
  --    - canceled / past_due -> reativação (re-assinou depois de cancelar,
  --      ou pagou de novo depois de uma cobrança recusada): trata igual à
  --      primeira ativação, período novo a partir de agora, nunca a partir
  --      do period_end antigo (que já não significa mais nada depois de um
  --      cancelamento ou de uma falha de pagamento)
  --    - qualquer outro (active) -> renovação de verdade, estende a partir
  --      do period_end anterior
  IF v_current_status IN ('pending', 'canceled', 'past_due') THEN
    UPDATE subscriptions
    SET status = 'active',
        current_period_start = now(),
        current_period_end = now() + v_interval,
        last_payment_at = p_paid_at,
        canceled_at = NULL,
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
