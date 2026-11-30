import Stripe from "https://esm.sh/stripe@14.25.0?target=deno";

export interface CreateStripeCheckoutParams {
  planName: string;
  plan: string;
  planId: string;
  price: number;
  payerEmail: string;
  userId: string;
  successUrl: string;
  cancelUrl: string;
  secretKey: string;
}

export type StripeCheckoutResult =
  | { ok: true; checkoutUrl: string; sessionId: string }
  | { ok: false; status: number; error: string };

export async function createStripeCheckoutSession(
  params: CreateStripeCheckoutParams,
): Promise<StripeCheckoutResult> {
  try {
    const stripe = new Stripe(params.secretKey, {
      apiVersion: "2024-06-20",
    });
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: params.payerEmail || undefined,
      client_reference_id: params.userId,
      line_items: [
        {
          price_data: {
            currency: "brl",
            unit_amount: Math.round(params.price * 100),
            recurring: { interval: "month" },
            product_data: { name: `Plano ${params.planName}` },
          },
          quantity: 1,
        },
      ],
      metadata: {
        user_id: params.userId,
        plan: params.plan,
        plan_id: params.planId,
      },
      subscription_data: {
        metadata: {
          user_id: params.userId,
          plan: params.plan,
          plan_id: params.planId,
        },
      },
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
    });

    if (!session.url || !session.id) {
      return { ok: false, status: 502, error: "A Stripe não retornou o link do checkout." };
    }

    return { ok: true, checkoutUrl: session.url, sessionId: session.id };
  } catch (error) {
    console.error("Stripe checkout error", error);
    return { ok: false, status: 502, error: "Não foi possível iniciar o checkout da Stripe." };
  }
}

export function createStripeClient(secretKey: string) {
  return new Stripe(secretKey, { apiVersion: "2024-06-20" });
}

export function resolveAppUrl(configuredAppUrl: string): URL | null {
  try {
    const appUrl = new URL(configuredAppUrl);
    if (
      !["http:", "https:"].includes(appUrl.protocol) ||
      ["localhost", "127.0.0.1", "::1"].includes(appUrl.hostname)
    ) {
      return null;
    }
    return appUrl;
  } catch {
    return null;
  }
}
