/// <reference path="../deno-shim.d.ts" />

// Equivalente ao register-paid-checkout (Mercado Pago), mas pro Asaas.
// Não altera nem substitui o register-paid-checkout original — os dois
// arquivos convivem. O Signup.tsx é que decide qual chamar.
//
// Mesmo contrato de sempre: recebe os dados de cadastro + plano, cria o
// usuário (service role, sem sessão de navegador — igual ao fluxo do MP,
// por isso o retorno de sucesso manda pro /login) e devolve { url } do
// checkout Asaas.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  ASAAS_PRODUCTION_URL,
  ASAAS_SANDBOX_URL,
  createAsaasCheckout,
} from "../_shared/asaas.ts";
import { resolveAppUrl } from "../_shared/mercadopago.ts";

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

// resolveAppUrl recusa localhost de propósito (é o comportamento certo pra
// produção: nunca aceitar um valor de origem malformado ou local ali).
// Só que isso quebra o `npm run dev`: sem esse caso especial, o checkout
// sempre volta pra PUBLIC_APP_URL (produção), o usuário termina o pagamento
// num domínio diferente de onde estava testando e perde a sessão. Local dev
// nunca é a origem confiável em produção, então esse desvio só vale quando a
// origem da requisição é mesmo localhost/127.0.0.1 — fora isso, continua
// valendo só o PUBLIC_APP_URL configurado, sem mudar nada pra quem usa o
// app publicado.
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método não permitido." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const asaasApiKey = Deno.env.get("ASAAS_API_KEY");

    if (!supabaseUrl || !serviceRoleKey || !asaasApiKey) {
      return json({ error: "Gateway de pagamento não configurado." }, 503);
    }

    // Mesma regra de segurança do resto do Asaas: sem ASAAS_ENV=production
    // explícito, nunca fala com a API de produção.
    const asaasBaseUrl =
      Deno.env.get("ASAAS_ENV") === "production"
        ? ASAAS_PRODUCTION_URL
        : ASAAS_SANDBOX_URL;

    const { fullName, email, dateOfBirth, password, plan } =
      (await req.json()) as {
        fullName?: string;
        email?: string;
        dateOfBirth?: string;
        password?: string;
        plan?: string;
      };

    if (!fullName || !email || !dateOfBirth || !password || !plan) {
      return json({ error: "Dados incompletos." }, 400);
    }
    if (plan !== "individual" && plan !== "familia") {
      return json({ error: "Plano inválido." }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: selectedPlan, error: planError } = await adminClient
      .from("plans")
      .select("id, name, period, price, is_active")
      .eq("name", plan)
      .eq("period", "monthly")
      .eq("is_active", true)
      .single();

    if (planError || !selectedPlan) {
      return json({ error: "Plano não encontrado ou inativo." }, 404);
    }

    const unitPrice = Number(selectedPlan.price);
    if (isNaN(unitPrice) || unitPrice <= 0) {
      return json({ error: "Valor do plano inválido." }, 400);
    }

    // Cria a conta primeiro (igual ao register-paid-checkout do MP): sem
    // isso não tem user_id pra vincular ao checkout. handle_new_user já
    // grava trial_ends_at + a linha "pending" em subscriptions.
    const { data: authData, error: signUpError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, date_of_birth: dateOfBirth, plan },
      });

    if (signUpError || !authData.user) {
      return json(
        { error: signUpError?.message || "Erro ao criar usuário." },
        400,
      );
    }

    const appUrl = resolveCallbackUrl(req);
    if (!appUrl) {
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return json(
        { error: "Configure PUBLIC_APP_URL com a URL pública do aplicativo." },
        503,
      );
    }
    const origin = appUrl.toString().replace(/\/$/, "");

    // Mesma lógica do create-asaas-checkout: primeira cobrança só vence
    // quando o trial acabar, não na hora do cadastro. handle_new_user acaba
    // de rodar (é trigger síncrono na criação do usuário), então já dá pra
    // ler o trial_ends_at que ele gravou.
    const { data: newSubscription, error: subscriptionError } = await adminClient
      .from("subscriptions")
      .select("trial_ends_at")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (subscriptionError) {
      console.error("Erro ao buscar assinatura recém-criada:", subscriptionError);
    }

    const trialEndsAt = newSubscription?.trial_ends_at
      ? new Date(newSubscription.trial_ends_at)
      : null;
    const firstChargeDate =
      trialEndsAt && trialEndsAt > new Date() ? trialEndsAt : new Date();
    const nextDueDate = firstChargeDate
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");

    // Sem sessão de navegador aqui (conta criada com service role), então
    // o retorno sempre vai pro /login — igual ao fluxo do MP. Passa o email
    // na URL só pra a tela de login poder pré-preencher o campo.
    const result = await createAsaasCheckout({
      planName: selectedPlan.name,
      price: unitPrice,
      userId: authData.user.id,
      successUrl: `${origin}/login?checkout=success&email=${encodeURIComponent(email)}`,
      cancelUrl: `${origin}/signup?checkout=cancel`,
      expiredUrl: `${origin}/signup?checkout=expired`,
      apiKey: asaasApiKey,
      nextDueDate,
      baseUrl: asaasBaseUrl,
    });

    if (!result.ok) {
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return json({ error: result.error }, result.status);
    }

    // Igual ao create-asaas-checkout: grava a transação "pending" ANTES de
    // entregar o link. É por essa linha (chave: id do checkout) que o
    // webhook (PAYMENT_CREATED) descobre de quem é o pagamento — sem ela,
    // o pagamento chega e não vincula em ninguém.
    const { error: pendingError } = await adminClient
      .from("payment_transactions")
      .insert({
        user_id: authData.user.id,
        plan_id: selectedPlan.id,
        provider: "asaas",
        provider_transaction_id: result.checkoutId,
        amount: unitPrice,
        status: "pending",
      });

    if (pendingError) {
      console.error("Erro ao registrar checkout pendente:", pendingError);
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return json({ error: "Erro ao registrar o pagamento." }, 500);
    }

    // De propósito, NÃO atualiza subscriptions.plan_id/price aqui — mesmo
    // motivo do create-asaas-checkout (achado 25/09): a linha pending em
    // payment_transactions (acima) já guarda pra qual plano é este
    // checkout; subscriptions só é atualizada de verdade dentro de
    // process_payment_confirmed, quando o pagamento confirma. Cadastrar e
    // abandonar o checkout sem pagar não deve deixar a conta marcada com
    // um plano que nunca foi cobrado.

    console.log("Cadastro + checkout Asaas criados:", {
      userId: authData.user.id,
      planId: selectedPlan.id,
      checkoutId: result.checkoutId,
    });

    return json({ url: result.checkoutUrl });
  } catch (error) {
    console.error("register-paid-checkout-asaas error", error);
    return json({ error: "Erro interno ao processar cadastro." }, 500);
  }
});
