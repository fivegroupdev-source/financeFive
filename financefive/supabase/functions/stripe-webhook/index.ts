/// <reference path="../deno-shim.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { createStripeClient } from "../_shared/stripe.ts";

const activeStatuses = new Set(["active", "trialing"]);

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Método não permitido.", { status: 405 });
  }

  const secretKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const signature = req.headers.get("Stripe-Signature");

  if (!secretKey || !webhookSecret || !supabaseUrl || !serviceRoleKey || !signature) {
    return new Response("Configuração do webhook incompleta.", { status: 500 });
  }

  try {
    const stripe = createStripeClient(secretKey);
    const payload = await req.text();
    const event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      webhookSecret,
    );
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    if (
      event.type === "checkout.session.completed" ||
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const resource = event.data.object;
      const subscription = event.type === "checkout.session.completed"
        ? await stripe.subscriptions.retrieve(resource.subscription)
        : resource;
      const metadata = subscription.metadata || resource.metadata || {};
      const userId = metadata.user_id || resource.client_reference_id;

      if (!userId) {
        console.warn("Evento Stripe sem user_id:", event.id);
        return new Response("OK", { status: 200 });
      }

      const status = subscription.status;
      const now = new Date().toISOString();
      const isActive = activeStatuses.has(status);
      const plan = metadata.plan;

      await adminClient.from("subscriptions").upsert(
        {
          user_id: userId,
          status,
          provider: "stripe",
          provider_subscription_id: subscription.id,
          updated_at: now,
        },
        { onConflict: "user_id" },
      );

      const profileUpdate: Record<string, string | null> = {
        subscription_status: status,
        stripe_subscription_id: subscription.id,
        stripe_customer_id: String(subscription.customer),
      };

      if (isActive && (plan === "individual" || plan === "familia")) {
        profileUpdate.plan = plan;
        profileUpdate.plan_started_at = now;
      } else if (!isActive) {
        profileUpdate.plan = "free";
      }

      await adminClient.from("profiles").update(profileUpdate).eq("user_id", userId);
    }

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("Stripe webhook error", error);
    return new Response("Webhook inválido.", { status: 400 });
  }
});
