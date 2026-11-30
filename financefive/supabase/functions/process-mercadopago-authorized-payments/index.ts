/// <reference path="../deno-shim.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const accessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");

  if (!supabaseUrl || !serviceRoleKey || !accessToken) {
    return new Response("Configuração incompleta.", { status: 500 });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const { data: pending, error } = await adminClient
    .from("mercadopago_authorized_payment_queue")
    .select("id, authorized_payment_id, attempts")
    .is("processed_at", null)
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at")
    .limit(20);

  if (error) {
    console.error("Erro ao ler fila Mercado Pago:", error);
    return new Response("Erro ao ler fila.", { status: 500 });
  }

  const webhookUrl = `${supabaseUrl}/functions/v1/mercadopago-webhook`;

  for (const item of pending ?? []) {
    const response = await fetch(
      `https://api.mercadopago.com/authorized_payments/${item.authorized_payment_id}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (response.ok) {
      await fetch(
        `${webhookUrl}?type=subscription_authorized_payment&data.id=${encodeURIComponent(item.authorized_payment_id)}`,
        { method: "POST" },
      );
      const { data: processedItem } = await adminClient
        .from("mercadopago_authorized_payment_queue")
        .select("processed_at")
        .eq("id", item.id)
        .maybeSingle();

      if (!processedItem?.processed_at) {
        const attempts = item.attempts + 1;
        const delayMinutes = Math.min(60, 2 ** Math.min(attempts, 5));
        await adminClient
          .from("mercadopago_authorized_payment_queue")
          .update({
            attempts,
            next_attempt_at: new Date(
              Date.now() + delayMinutes * 60_000,
            ).toISOString(),
            last_error: "Assinatura ainda não reconciliada",
            updated_at: new Date().toISOString(),
          })
          .eq("id", item.id);
      }
      continue;
    }

    const attempts = item.attempts + 1;
    const delayMinutes = Math.min(60, 2 ** Math.min(attempts, 5));
    const responseText = await response.text();
    console.error("Erro no retry de authorized payment:", {
      dataId: item.authorized_payment_id,
      status: response.status,
      attempts,
      response: responseText,
    });
    await adminClient
      .from("mercadopago_authorized_payment_queue")
      .update({
        attempts,
        next_attempt_at: new Date(Date.now() + delayMinutes * 60_000).toISOString(),
        last_error: responseText,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id);
  }

  return Response.json({ processed: pending?.length ?? 0 });
});