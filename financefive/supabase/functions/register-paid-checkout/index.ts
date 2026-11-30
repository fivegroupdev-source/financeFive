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
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const mpAccessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");

    if (!supabaseUrl || !serviceRoleKey || !mpAccessToken) {
      return json({ error: "Gateway de pagamento não configurado." }, 503);
    }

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

    const appUrl = resolveAppUrl(
      Deno.env.get("PUBLIC_APP_URL") || req.headers.get("origin") || "",
    );
    if (!appUrl) {
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return json(
        { error: "Configure PUBLIC_APP_URL com a URL pública do aplicativo." },
        503,
      );
    }
    const origin = appUrl.toString().replace(/\/$/, "");

    const result = await createMercadoPagoPreapproval({
      planName: selectedPlan.name,
      plan,
      planId: selectedPlan.id,
      price: unitPrice,
      payerEmail: email,
      userId: authData.user.id,
      backUrl: `${origin}/login?checkout=success`,
      notificationUrl: `${supabaseUrl}/functions/v1/mercadopago-webhook`,
      accessToken: mpAccessToken,
    });

    if (!result.ok) {
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return json({ error: "Não foi possível iniciar o checkout." }, result.status);
    }

    return json({ url: result.checkoutUrl });
  } catch (error) {
    console.error("register-paid-checkout error", error);
    return json({ error: "Erro interno ao processar cadastro." }, 500);
  }
});