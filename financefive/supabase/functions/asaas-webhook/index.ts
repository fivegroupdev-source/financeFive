/// <reference path="../deno-shim.d.ts" />

// Webhook do Asaas.
//
// O que faz:
//   1. confere o token do Asaas (cabeçalho asaas-access-token);
//   2. registra no log o evento recebido;
//   3. PAYMENT_CREATED: vincula provider_customer_id/provider_subscription_id
//      à linha "pending" que create-asaas-checkout ou register-paid-checkout-
//      asaas gravaram antes de entregar o link do checkout;
//   4. PAYMENT_CONFIRMED: chama process_payment_confirmed (ativação/renovação
//      de verdade, idempotente por payment.id);
//   5. PAYMENT_OVERDUE / PAYMENT_CREDIT_CARD_CAPTURE_REFUSED: chama
//      process_payment_failed (corta acesso na hora, sem carência);
//   6. CHECKOUT_PAID: só log, confirmação auxiliar sem gravação própria.
//
// Sempre responde 200 (mesmo em erro interno) pra não fazer o Asaas pausar a
// fila de reenvio — problemas vão pro log, nunca pro código de resposta.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

// Comparação que não revela, pelo tempo de resposta, quantos caracteres do
// token estavam certos.
const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Método não permitido.", { status: 405 });
  }

  const expectedToken = Deno.env.get("ASAAS_WEBHOOK_TOKEN");
  const apiKey = Deno.env.get("ASAAS_API_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!expectedToken || !apiKey || !supabaseUrl || !serviceRoleKey) {
    console.error("Configuração incompleta do webhook do Asaas.");
    return new Response("Configuração incompleta.", { status: 500 });
  }

  // 1. Quem chamou é mesmo o Asaas? Sem o token certo, não processa nada.
  const receivedToken = req.headers.get("asaas-access-token") ?? "";
  if (!safeEqual(receivedToken, expectedToken)) {
        console.warn("Webhook Asaas com token inválido.", {
      headerPresente: receivedToken.length > 0,
      tamanhoRecebido: receivedToken.length,
      tamanhoEsperado: expectedToken.length,
    });
    return new Response("Não autorizado.", { status: 401 });
  }

  // A partir daqui, sempre respondemos 200: se a gente devolver erro, o Asaas
  // reenvia e pode pausar a fila de avisos. Problemas vão para o log.
  try {
    const event = await req.json().catch(() => null);

    // FASE 1 apenas: o payload inteiro no log. Ele pode conter dados pessoais
    // do pagador; na fase 2 isso deve ser reduzido a ids e status.
    console.log("Webhook Asaas recebido:", JSON.stringify(event));

    const eventName: string | undefined = event?.event;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    if (eventName === "PAYMENT_CREATED") {
      const payment = event?.payment;
      const checkoutSession: string | undefined = payment?.checkoutSession;

      if (!checkoutSession) {
        console.warn("PAYMENT_CREATED sem checkoutSession, ignorando.", payment?.id);
      } else {
        const { data: pending, error: pendingError } = await adminClient
          .from("payment_transactions")
          .select("id, user_id, plan_id, status")
          .eq("provider", "asaas")
          .eq("provider_transaction_id", checkoutSession)
          .maybeSingle();

        console.log("PAYMENT_CREATED processado:", {
          checkoutSession,
          subscriptionId: payment?.subscription,
          dueDate: payment?.dueDate,
          status: payment?.status,
          customer: payment?.customer,
          found: Boolean(pending),
          pending,
          error: pendingError?.message,
        });

        if (pending) {
          const { error: updateTxError } = await adminClient
            .from("payment_transactions")
            .update({ status: "authorized" })
            .eq("id", pending.id);

          if (updateTxError) {
            console.error("Erro ao atualizar payment_transactions:", updateTxError.message);
          }

          const { error: updateSubError } = await adminClient
            .from("subscriptions")
            .update({
              provider: "asaas",
              provider_customer_id: payment?.customer,
              provider_subscription_id: payment?.subscription,
            })
            .eq("user_id", pending.user_id);

          if (updateSubError) {
            console.error("Erro ao gravar subscriptions:", updateSubError.message);
          }
        } else {
          console.warn("PAYMENT_CREATED sem linha pending correspondente:", checkoutSession);
        }
      }
    }

    if (eventName === "CHECKOUT_PAID") {
      console.log("CHECKOUT_PAID recebido (confirmação auxiliar, sem gravação):", {
        checkoutId: event?.checkout?.id,
        externalReference: event?.checkout?.externalReference,
      });
    }

    // Falha/vencimento de cobrança: perde acesso na hora, sem carência (regra
    // combinada com o Enzo). PAYMENT_OVERDUE é o boleto/pix que venceu sem
    // pagar; PAYMENT_CREDIT_CARD_CAPTURE_REFUSED é a recusa na captura do
    // cartão. Os dois tratam a assinatura como "precisa reativar" — mesmo
    // caminho que process_payment_confirmed já usa pra reativação depois de
    // um cancelamento (status vira algo != 'active'/'canceled-dentro-do-
    // período', o hook de acesso do frontend corta sozinho, sem precisar
    // ensinar um conceito novo pra ele).
    if (eventName === "PAYMENT_OVERDUE" || eventName === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED") {
      const payment = event?.payment;
      const providerSubscriptionId: string | undefined = payment?.subscription;

      if (!providerSubscriptionId) {
        console.warn(`${eventName} sem payment.subscription, ignorando.`, payment?.id);
      } else {
        const { error: rpcError } = await adminClient.rpc("process_payment_failed", {
          p_provider_subscription_id: providerSubscriptionId,
          p_event_name: eventName,
        });

        if (rpcError) {
          console.error(`Erro ao processar ${eventName}:`, rpcError.message);
        } else {
          console.log(`${eventName} processado:`, { providerSubscriptionId, paymentId: payment?.id });
        }
      }
    }

    if (eventName === "PAYMENT_CONFIRMED") {
      const payment = event?.payment;
      // payment.id é único por cobrança (inclusive renovações) — é a chave
      // de verdade. checkoutSession só existe na cobrança que veio de um
      // checkout (a primeira); em renovações pode nem vir preenchido, por
      // isso não pode mais ser a chave de idempotência.
      const providerPaymentId: string | undefined = payment?.id;
      const providerSubscriptionId: string | undefined = payment?.subscription;
      const checkoutSession: string | null = payment?.checkoutSession ?? null;

      if (!providerPaymentId || !providerSubscriptionId) {
        console.warn("PAYMENT_CONFIRMED sem payment.id ou subscription, ignorando.", payment?.id);
      } else {
        const { error: rpcError } = await adminClient.rpc("process_payment_confirmed", {
          p_provider_subscription_id: providerSubscriptionId,
          p_provider_payment_id: providerPaymentId,
          p_checkout_session: checkoutSession,
          p_paid_at: payment?.confirmedDate ?? payment?.paymentDate ?? new Date().toISOString(),
        });

        if (rpcError) {
          console.error("Erro ao processar PAYMENT_CONFIRMED:", rpcError.message);
        } else {
          console.log("PAYMENT_CONFIRMED processado com sucesso:", { providerPaymentId, checkoutSession, providerSubscriptionId });
        }
      }
    }

  } catch (error) {
    console.error("Erro ao processar webhook do Asaas:", error);
  }

  return new Response("OK", { status: 200 });
});