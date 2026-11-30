// supabase/functions/_shared/asaas.ts
//
// Módulo compartilhado do Asaas. Espelha o padrão de _shared/mercadopago.ts:
// as Edge Functions só montam os parâmetros e chamam a função daqui, e a
// conversa com a API do gateway fica num lugar só.
//
// Este arquivo NÃO altera nada do Mercado Pago. Ele é novo e independente.

// Por padrão aponta para o SANDBOX de propósito: se alguém esquecer de passar
// baseUrl, o pior que acontece é um teste, nunca uma cobrança real.
// Sandbox e Produção têm chaves diferentes; misturar os dois dá 401.
export const ASAAS_SANDBOX_URL = "https://api-sandbox.asaas.com/v3";
export const ASAAS_PRODUCTION_URL = "https://api.asaas.com/v3";

export interface CreateAsaasCheckoutParams {
  planName: string;
  price: number;
  // Vira o externalReference do checkout: é como o webhook vai saber
  // de qual usuário é a assinatura (mesmo papel do external_reference do MP).
  userId: string;
  successUrl: string;
  cancelUrl: string;
  expiredUrl: string;
  // Chave da API (secret ASAAS_API_KEY). Lida na Edge Function, nunca no frontend.
  apiKey: string;
  baseUrl?: string;
    // Obrigatório: o Asaas recusa a assinatura sem esse campo (confirmado no
  // Sandbox). É a data da primeira cobrança. Formato: "YYYY-MM-DD HH:mm:ss".
  nextDueDate: string;
}

export type AsaasCheckoutResult =
  | { ok: true; checkoutUrl: string; checkoutId: string }
  | { ok: false; status: number; error: string };

export async function createAsaasCheckout(
  params: CreateAsaasCheckoutParams,
): Promise<AsaasCheckoutResult> {
  const baseUrl = params.baseUrl ?? ASAAS_SANDBOX_URL;

  const asaasResponse = await fetch(`${baseUrl}/checkouts`, {
    method: "POST",
    headers: {
      // O Asaas autentica pelo cabeçalho access_token (não é "Authorization: Bearer").
      access_token: params.apiKey,
      "Content-Type": "application/json",
      // Obrigatório em contas novas do Asaas.
      "User-Agent": "finance-five",
    },
    body: JSON.stringify({
      // Só cartão por enquanto: oferecer Pix exige cadastrar uma chave Pix
      // na conta Asaas primeiro (não é feito ainda). Quando isso for
      // configurado, é só voltar a incluir "PIX" aqui — o resto do fluxo
      // (webhook, ativação) já funciona igual pra qualquer forma de pagamento.
      billingTypes: ["CREDIT_CARD"],
      // RECURRENT = assinatura. Exige o objeto "subscription" abaixo.
      chargeTypes: ["RECURRENT"],
      // Aceita entre 10 e 1440 minutos. Depois disso o link expira.
      minutesToExpire: 60,
      externalReference: params.userId,
      callback: {
        successUrl: params.successUrl,
        cancelUrl: params.cancelUrl,
        expiredUrl: params.expiredUrl,
      },
      items: [
        {
          name: `Plano ${params.planName}`,
          description: `Assinatura mensal - Plano ${params.planName}`,
          quantity: 1,
          value: params.price,
        },
      ],
      // Sem customerData de propósito: o pagador preenche os dados no próprio
      // checkout. Isso evita a gente montar cadastro de cliente agora.
     subscription: {
        cycle: "MONTHLY",
        nextDueDate: params.nextDueDate,
      },
    }),
  });

  const responseText = await asaasResponse.text();
  let data: Record<string, any> = {};

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      console.error("Asaas response não é JSON:", responseText);
      return { ok: false, status: 502, error: "Resposta inválida do Asaas." };
    }
  }

  // Criar o checkout NÃO significa que o pagamento foi feito. Só devolve o
  // link da página de pagamento. Quem confirma pagamento é o webhook
  // (evento CHECKOUT_PAID), que vai reconsultar a API antes de gravar no banco.
  if (!asaasResponse.ok || !data.link || !data.id) {
    console.error("Asaas status:", asaasResponse.status);
    console.error("Asaas body:", responseText);

    // Formato de erro assumido: { errors: [{ code, description }] }.
    // Confirmar no primeiro erro real que aparecer no Sandbox.
    const apiErrors = Array.isArray(data.errors)
      ? data.errors
          .map((e: any) => [e.code, e.description].filter(Boolean).join(": "))
          .filter(Boolean)
          .join("; ")
      : "";

    return {
      ok: false,
      status: 502,
      error: `Asaas: ${apiErrors || `HTTP ${asaasResponse.status}`}`,
    };
  }

  return { ok: true, checkoutUrl: data.link, checkoutId: data.id };
}

export interface CancelAsaasSubscriptionParams {
  // provider_subscription_id (ex: "sub_xxx"), não o id interno da nossa tabela.
  providerSubscriptionId: string;
  apiKey: string;
  baseUrl?: string;
}

export type CancelAsaasSubscriptionResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

export async function cancelAsaasSubscription(
  params: CancelAsaasSubscriptionParams,
): Promise<CancelAsaasSubscriptionResult> {
  const baseUrl = params.baseUrl ?? ASAAS_SANDBOX_URL;

  const asaasResponse = await fetch(
    `${baseUrl}/subscriptions/${params.providerSubscriptionId}`,
    {
      method: "DELETE",
      headers: {
        access_token: params.apiKey,
        "User-Agent": "finance-five",
      },
    },
  );

  // 404 significa que a assinatura já não existe no Asaas (removida antes,
  // ou nunca chegou a ser criada de fato). Pro nosso lado isso é o mesmo
  // resultado que um cancelamento bem-sucedido: idempotente de propósito,
  // mesmo padrão do resto do projeto (banco como dono do estado, sem
  // depender de o Asaas nunca repetir uma chamada).
  if (asaasResponse.ok || asaasResponse.status === 404) {
    return { ok: true };
  }

  const responseText = await asaasResponse.text();
  console.error("Asaas cancel status:", asaasResponse.status);
  console.error("Asaas cancel body:", responseText);

  return {
    ok: false,
    status: 502,
    error: `Asaas: HTTP ${asaasResponse.status}`,
  };
}
