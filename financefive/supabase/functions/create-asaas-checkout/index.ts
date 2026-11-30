/// <reference path="../deno-shim.d.ts" />

// Edge Function NOVA (não substitui nem altera create-checkout-session).
// Mesmo contrato com o frontend: recebe { plan } e devolve { url }.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  ASAAS_PRODUCTION_URL,
  ASAAS_SANDBOX_URL,
  createAsaasCheckout,
} from "../_shared/asaas.ts";
// Reuso só de leitura: resolveAppUrl não tem nada de específico do Mercado Pago.
// Se um dia o MP for removido, essa função deve ir para um módulo neutro.
import { resolveAppUrl } from "../_shared/mercadopago.ts";

// resolveAppUrl recusa localhost de propósito (certo pra produção: nunca
// aceitar uma origem local ou malformada ali). Só que isso quebra o
// `npm run dev`: sem esse caso especial, o checkout sempre volta pra
// PUBLIC_APP_URL (produção), a pessoa termina o pagamento num domínio
// diferente de onde estava testando e perde a sessão local — foi o que
// aconteceu ao testar a renovação: pagou no Asaas Sandbox e caiu de volta
// no site de produção pedindo login de novo. Local dev nunca é a origem
// confiável em produção, então esse desvio só vale quando a origem da
// requisição é mesmo localhost/127.0.0.1 — fora isso, continua valendo só
// o PUBLIC_APP_URL configurado, sem mudar nada pra quem usa o app publicado.
function resolveCallbackUrl(req: Request): URL | null {
  const requestOrigin = req.headers.get("origin") || "";
  // localhost/127.0.0.1 cobre o acesso "Local" do Vite; as faixas
  // 192.168.x.x, 10.x.x.x e 172.16-31.x.x cobrem o acesso "Network" que o
  // Vite também oferece por padrão (host: "::") — nunca é um domínio de
  // produção de verdade, então é seguro tratar do mesmo jeito.
  const isLocalDevOrigin =
    /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i.test(
      requestOrigin,
    );
  if (isLocalDevOrigin) {
    try {
      return new URL(requestOrigin);
    } catch {
      // segue pro caminho normal abaixo
    }
  }
  return resolveAppUrl(Deno.env.get("PUBLIC_APP_URL") || requestOrigin);
}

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
    // Secret novo. Ausente ou qualquer valor != "production" cai no Sandbox
    // por padrão — mesma filosofia de segurança do _shared/asaas.ts (nunca
    // cobrar de verdade por esquecimento).
    const asaasBaseUrl =
      Deno.env.get("ASAAS_ENV") === "production"
        ? ASAAS_PRODUCTION_URL
        : ASAAS_SANDBOX_URL;

    if (!supabaseUrl || !anonKey || !asaasApiKey || !serviceRoleKey) {
      return json({ error: "Gateway de pagamento não configurado." }, 503);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await authClient.auth.getUser();
    if (userError || !user) {
      return json({ error: "Não autorizado." }, 401);
    }

    const { plan } = (await req.json()) as { plan?: string };
    if (plan !== "individual" && plan !== "familia") {
      return json({ error: "Plano inválido." }, 400);
    }

    // O preço vem do banco, nunca do cliente.
    const { data: selectedPlan, error: planError } = await authClient
      .from("plans")
      .select("id, name, period, price, is_active")
      .eq("name", plan)
      .eq("period", "monthly")
      .eq("is_active", true)
      .single();

    if (planError || !selectedPlan) {
      console.error("Erro ao buscar plano:", planError);
      return json({ error: "Plano não encontrado ou inativo." }, 404);
    }

    const unitPrice = Number(selectedPlan.price);
    if (isNaN(unitPrice) || unitPrice <= 0) {
      return json({ error: "Valor do plano inválido." }, 400);
    }

    // A linha de subscriptions já existe desde o cadastro (trigger
    // handle_new_user grava trial_ends_at na hora). Se o usuário ainda está
    // no trial (status "pending", nunca teve uma cobrança confirmada), a
    // primeira cobrança só deve vencer quando o trial acabar — não hoje.
    //
    // Importante: isso só vale pra quem ainda não pagou nenhuma vez. Pra
    // quem está renovando de verdade (status "active", "canceled" ou
    // "past_due"), o trial_ends_at é só um resquício antigo do cadastro —
    // não pode adiar a cobrança pra lá. Sem esse cuidado, alguém que
    // cancelou e volta a assinar hoje ganhava uma cobrança com vencimento
    // daqui a semanas, o Asaas autorizava o cartão mas só confirmava o
    // pagamento na data de vencimento (não na hora) — foi exatamente esse
    // bug que fez o PAYMENT_CONFIRMED nunca chegar no teste de renovação.
    const { data: existingSubscription, error: subscriptionError } = await authClient
      .from("subscriptions")
      .select("trial_ends_at, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (subscriptionError) {
      console.error("Erro ao buscar assinatura:", subscriptionError);
      return json({ error: "Erro ao verificar assinatura." }, 500);
    }

    const stillInFirstTrial = existingSubscription?.status === "pending";
    const trialEndsAt =
      stillInFirstTrial && existingSubscription?.trial_ends_at
        ? new Date(existingSubscription.trial_ends_at)
        : null;
    const firstChargeDate =
      trialEndsAt && trialEndsAt > new Date() ? trialEndsAt : new Date();

    const appUrl = resolveCallbackUrl(req);
    if (!appUrl) {
      return json(
        { error: "Configure PUBLIC_APP_URL com a URL pública do aplicativo." },
        503,
      );
    }
    const origin = appUrl.toString().replace(/\/$/, "");

    // Vencimento da primeira cobrança: fim do trial (se ainda em trial) ou
    // agora. Ver bloco acima.
    const nextDueDate = firstChargeDate
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");

    const result = await createAsaasCheckout({
      planName: selectedPlan.name,
      price: unitPrice,
      userId: user.id,
      successUrl: `${origin}/dashboard?checkout=success`,
      cancelUrl: `${origin}/dashboard?checkout=cancel`,
      expiredUrl: `${origin}/dashboard?checkout=expired`,
      apiKey: asaasApiKey,
      nextDueDate,
      baseUrl: asaasBaseUrl,
    });

    if (!result.ok) {
      return json({ error: result.error }, result.status);
    }

        // Registra o checkout como "pending" ANTES de entregar o link. O webhook
    // do Asaas pode não trazer o id do usuário, então é por esta linha (chave:
    // id do checkout) que ele vai descobrir de quem é o pagamento.
    // Usa service role porque o cliente não pode escrever nesta tabela.
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { error: pendingError } = await adminClient
      .from("payment_transactions")
      .insert({
        user_id: user.id,
        plan_id: selectedPlan.id,
        provider: "asaas",
        provider_transaction_id: result.checkoutId,
        amount: unitPrice,
        status: "pending",
      });

    if (pendingError) {
      console.error("Erro ao registrar checkout pendente:", pendingError);
      return json({ error: "Erro ao registrar o pagamento." }, 500);
    }

    // De propósito, NÃO atualiza subscriptions.plan_id/price aqui. Achado
    // 25/09: fazer isso na criação do checkout (antes de qualquer
    // pagamento) deixava o plano "trocado" na tela mesmo quando a pessoa
    // clicava em Assinar/Trocar e desistia sem pagar — o botão passava a
    // mostrar "Renovar" pro plano novo, sem nunca ter sido cobrado. A
    // linha pending em payment_transactions (acima) já guarda pra qual
    // plano é este checkout; subscriptions só é atualizada de verdade
    // dentro de process_payment_confirmed, quando o pagamento é
    // confirmado de fato pelo webhook.

    // Log só com ids (sem e-mail), para não vazar dado pessoal nos logs.
    console.log("Checkout Asaas criado:", {
      userId: user.id,
      planId: selectedPlan.id,
      checkoutId: result.checkoutId,
    });

    return json({ url: result.checkoutUrl });
  } catch (error) {
    console.error("create-asaas-checkout error", error);
    return json({ error: "Erro interno ao iniciar pagamento." }, 500);
  }
});