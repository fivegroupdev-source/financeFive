export interface CreatePreapprovalParams {
  planName: string;
  plan: string;
  planId: string;
  price: number;
  payerEmail: string;
  userId: string;
  backUrl: string;
  notificationUrl: string;
  accessToken: string;
}

export type PreapprovalResult =
  | { ok: true; checkoutUrl: string }
  | { ok: false; status: number; error: string };

export async function createMercadoPagoPreapproval(
  params: CreatePreapprovalParams,
): Promise<PreapprovalResult> {
  const mpResponse = await fetch("https://api.mercadopago.com/preapproval", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      reason: `Plano ${params.planName}`,
      payer_email: params.payerEmail,
      external_reference: params.userId,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: params.price,
        currency_id: "BRL",
      },
      back_url: params.backUrl,
      notification_url: params.notificationUrl,
      metadata: {
        user_id: params.userId,
        plan: params.plan,
        plan_id: params.planId,
      },
    }),
  });

  const responseText = await mpResponse.text();
  let mpData: Record<string, any> = {};

  if (responseText) {
    try {
      mpData = JSON.parse(responseText);
    } catch {
      console.error("Mercado Pago response não é JSON:", responseText);
      return { ok: false, status: 502, error: "Resposta inválida do Mercado Pago." };
    }
  }

  if (!mpResponse.ok || !mpData.init_point) {
    console.error("Mercado Pago status:", mpResponse.status);
    console.error("Mercado Pago body:", responseText);

    const causes = mpData.cause
      ?.map((c: any) => [c.code, c.description].filter(Boolean).join(": "))
      .filter(Boolean)
      .join("; ");
    const gatewayMessage =
      [mpData.message || mpData.error, mpData.description, causes]
        .filter(Boolean)
        .join(" - ") || `HTTP ${mpResponse.status}`;

    return { ok: false, status: 502, error: `Mercado Pago: ${gatewayMessage}` };
  }

  // Bug do Mercado Pago (desde ~04/09/2026): o init_point vem com
  // "activation=true", que quebra a página de checkout deles.
  const checkoutUrl = new URL(mpData.init_point);
  checkoutUrl.searchParams.delete("activation");

  return { ok: true, checkoutUrl: checkoutUrl.toString() };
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