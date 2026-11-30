-- Nova function: corta acesso na hora quando uma cobrança de renovação
-- falha (PAYMENT_OVERDUE = boleto/pix venceu sem pagar; PAYMENT_CREDIT_
-- CARD_CAPTURE_REFUSED = cartão recusado na captura).
--
-- Regra combinada com o Enzo (22/09): falha uma renovação -> perde acesso
-- na hora, sem carência. Antes desta migration, esses dois eventos do
-- webhook do Asaas não eram tratados de jeito nenhum — a assinatura
-- continuava 'active' até o current_period_end original vencer sozinho,
-- então quem tinha o cartão recusado mantinha acesso premium indevido por
-- até um ciclo inteiro.
--
-- Reaproveita o vocabulário de status que o webhook do Mercado Pago já usa
-- pra esse mesmo tipo de evento ("paused" -> 'past_due') em vez de inventar
-- um valor novo — mantém os dois gateways falando a mesma língua de status,
-- e o hook de acesso do frontend (usePremiumAccess / getSubscriptionAccessInfo)
-- já corta acesso sozinho pra qualquer status que não seja 'active' nem
-- 'canceled-dentro-do-período': nenhuma mudança de código no frontend foi
-- necessária pra essa parte.
--
-- current_period_end é levado pra "agora" explicitamente (em vez de só
-- trocar o status) pra garantir a regra "sem carência" mesmo se a cobrança
-- recusada tiver dueDate no futuro perto — não depende de coincidência de
-- datas.
--
-- process_payment_confirmed (ver migration 20260923170000) já trata
-- status = 'past_due' igual a 'canceled' na reativação: se a pessoa pagar
-- de novo depois de um past_due, o período reinicia do zero a partir de
-- agora, nunca do current_period_end antigo (que essa mesma function acaba
-- de zerar).

CREATE OR REPLACE FUNCTION public.process_payment_failed(
  p_provider_subscription_id text,
  p_event_name text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subscription_id uuid;
  v_current_status text;
BEGIN
  SELECT id, status INTO v_subscription_id, v_current_status
  FROM subscriptions
  WHERE provider_subscription_id = p_provider_subscription_id
  FOR UPDATE;

  IF v_subscription_id IS NULL THEN
    RAISE EXCEPTION 'subscription não encontrada para provider_subscription_id %', p_provider_subscription_id;
  END IF;

  -- Já cancelada ou já sinalizada como past_due: nada a fazer (idempotente
  -- pra reentrega do mesmo evento, ou pra um segundo evento de falha
  -- chegando antes da pessoa reagir ao primeiro).
  IF v_current_status IN ('canceled', 'past_due') THEN
    RETURN;
  END IF;

  UPDATE subscriptions
  SET status = 'past_due',
      current_period_end = LEAST(current_period_end, now()),
      updated_at = now()
  WHERE id = v_subscription_id;

  RAISE LOG 'process_payment_failed: assinatura % marcada past_due (evento %)', v_subscription_id, p_event_name;
END;
$$;
