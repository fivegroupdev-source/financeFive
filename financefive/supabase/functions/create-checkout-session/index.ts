/// <reference path="../deno-shim.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { createMercadoPagoPreapproval, resolveAppUrl } from "../_shared/mercadopago.ts";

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
    const mpAccessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");

    if (!supabaseUrl || !anonKey || !mpAccessToken) {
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

    const appUrl = resolveAppUrl(
      Deno.env.get("PUBLIC_APP_URL") || req.headers.get("origin") || "",
    );
    if (!appUrl) {
      return json(
        { error: "Configure PUBLIC_APP_URL com a URL pública do aplicativo." },
        503,
      );
    }
    const origin = appUrl.toString().replace(/\/$/, "");
console.log("Criando assinatura Mercado Pago:", {
  userId: user.id,
  email: user.email,
  plan,
  planId: selectedPlan.id,
  price: unitPrice,
});
    const result = await createMercadoPagoPreapproval({
      planName: selectedPlan.name,
      plan,
      planId: selectedPlan.id,
      price: unitPrice,
      payerEmail: user.email || "",
      userId: user.id,
      backUrl: `${origin}/dashboard?checkout=success`,
      notificationUrl: `${supabaseUrl}/functions/v1/mercadopago-webhook`,
      accessToken: mpAccessToken,
    });

    if (!result.ok) {
      return json({ error: result.error }, result.status);
    }

    return json({ url: result.checkoutUrl });
  } catch (error) {
    console.error("create-checkout-session error", error);
    return json({ error: "Erro interno ao iniciar pagamento." }, 500);
  }
});