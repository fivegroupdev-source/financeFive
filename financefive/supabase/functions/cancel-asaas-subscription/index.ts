/// <reference path="../deno-shim.d.ts" />

// Edge Function nova: cancela a assinatura recorrente do usuário no Asaas.
// Mesmo padrão de auth e estrutura do create-asaas-checkout.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  ASAAS_PRODUCTION_URL,
  ASAAS_SANDBOX_URL,
  cancelAsaasSubscription,
} from "../_shared/asaas.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método não permitido." }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Não autorizado." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const asaasApiKey = Deno.env.get("ASAAS_API_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !asaasApiKey || !serviceRoleKey) {
      return json({ error: "Gateway de pagamento não configurado." }, 503);
    }

    // Mesma regra de segurança do create-asaas-checkout: sem ASAAS_ENV=production
    // explícito, nunca fala com a API de produção do Asaas.
    const asaasBaseUrl =
      Deno.env.get("ASAAS_ENV") === "production"
        ? ASAAS_PRODUCTION_URL
        : ASAAS_SANDBOX_URL;

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await authClient.auth.getUser();
    if (userError || !user) {
      return json({ error: "Não autorizado." }, 401);
    }

    const { data: subscription, error: subscriptionError } = await authClient
      .from("subscriptions")
      .select("status, provider, provider_subscription_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (subscriptionError) {
      console.error("Erro ao buscar assinatura:", subscriptionError);
      return json({ error: "Erro ao verificar assinatura." }, 500);
    }

    if (!subscription) {
      return json({ error: "Nenhuma assinatura encontrada." }, 404);
    }

    // Assinatura veio de outro gateway (hoje, Mercado Pago): não dá pra
    // cancelar aqui. Sem essa checagem, um DELETE no Asaas com o id de uma
    // assinatura que não existe lá volta 404 — que este código trata como
    // sucesso (idempotência) — e a gente marcaria "canceled" no banco sem
    // ter cancelado a cobrança de verdade no gateway certo.
    if (subscription.provider && subscription.provider !== "asaas") {
      return json(
        {
          error:
            "Cancelamento automático ainda não está disponível para assinaturas feitas pelo Mercado Pago. Entre em contato com o suporte.",
        },
        409,
      );
    }

    // Já cancelada: idempotente, não chama o Asaas de novo à toa.
    if (subscription.status === "canceled") {
      return json({ canceled: true, alreadyCanceled: true });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Sem provider_subscription_id: o usuário nunca chegou a configurar
    // pagamento (só trial). Não há nada pra cancelar no Asaas — o acesso já
    // termina sozinho quando trial_ends_at vencer. Marcamos canceled mesmo
    // assim só pra não deixar o botão de "cancelar" sem efeito nenhum do
    // ponto de vista do usuário, e pra não tentar reabrir cobrança depois
    // se ele checkout novamente (o fluxo de checkout sempre faz update, não
    // depende de status prévio).
    if (!subscription.provider_subscription_id) {
      const { error: updateError } = await adminClient
        .from("subscriptions")
        .update({ status: "canceled", canceled_at: new Date().toISOString() })
        .eq("user_id", user.id);

      if (updateError) {
        console.error("Erro ao cancelar assinatura sem provider:", updateError);
        return json({ error: "Erro ao cancelar." }, 500);
      }

      return json({ canceled: true });
    }

    const result = await cancelAsaasSubscription({
      providerSubscriptionId: subscription.provider_subscription_id,
      apiKey: asaasApiKey,
      baseUrl: asaasBaseUrl,
    });

    if (!result.ok) {
      return json({ error: result.error }, result.status);
    }

    // Banco como dono do estado: só depois de confirmar que o Asaas não vai
    // mais cobrar é que a nossa linha reflete o cancelamento. status deixa
    // de ser 'active'/'pending' — o hook de acesso do frontend (que já
    // combina trial_ends_at OU status === 'active') cuida do resto sozinho:
    // se ainda está no trial, continua tendo acesso até vencer; se já era
    // assinante pago, perde o acesso agora.
    const { error: updateError } = await adminClient
      .from("subscriptions")
      .update({ status: "canceled", canceled_at: new Date().toISOString() })
      .eq("user_id", user.id);

    if (updateError) {
      console.error("Erro ao gravar cancelamento:", updateError);
      return json({ error: "Erro ao registrar cancelamento." }, 500);
    }

    console.log("Assinatura Asaas cancelada:", {
      userId: user.id,
      providerSubscriptionId: subscription.provider_subscription_id,
    });

    return json({ canceled: true });
  } catch (error) {
    console.error("cancel-asaas-subscription error", error);
    return json({ error: "Erro interno ao cancelar assinatura." }, 500);
  }
});
