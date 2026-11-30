/// <reference path="../deno-shim.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

Deno.serve(async (req: Request) => {
  // ============================================================
  // 1. ACEITAR APENAS POST
  // ============================================================

  if (req.method !== "POST") {
    return new Response("Método não permitido.", { status: 405 });
  }

  try {
    // ============================================================
    // 2. LER NOTIFICAÇÃO DO MERCADO PAGO
    // ============================================================

    const body = await req.json().catch(() => ({})) as {
      type?: string;
      topic?: string;
      data?: { id?: string };
      id?: string;
    };

    const url = new URL(req.url);

    const topic =
      url.searchParams.get("type") ||
      url.searchParams.get("topic") ||
      body.type ||
      body.topic;

    const dataId =
      url.searchParams.get("data.id") ||
      url.searchParams.get("id") ||
      body.data?.id ||
      body.id;

    console.log("Webhook Mercado Pago recebido:", {
      topic,
      dataId,
    });

    // ============================================================
    // 3. VARIÁVEIS DE AMBIENTE
    // ============================================================

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get(
      "SUPABASE_SERVICE_ROLE_KEY",
    );
    const accessToken = Deno.env.get(
      "MERCADOPAGO_ACCESS_TOKEN",
    );

    if (!supabaseUrl || !serviceRoleKey || !accessToken) {
      console.error(
        "Configuração incompleta do webhook do Mercado Pago.",
      );

      return new Response(
        "Configuração incompleta.",
        { status: 500 },
      );
    }

    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
    );

    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
    };

    // ============================================================
    // 4. VALIDAR EVENTO
    // ============================================================

    if (!topic || !dataId) {
      console.warn(
        "Notificação do Mercado Pago sem tipo ou ID:",
        {
          topic,
          dataId,
        },
      );

      return new Response("OK", { status: 200 });
    }

    // ============================================================
    // 5. EVENTO DE ASSINATURA
    // subscription_preapproval
    // ============================================================

    if (topic === "subscription_preapproval") {
      const res = await fetch(
        `https://api.mercadopago.com/preapproval/${dataId}`,
        {
          headers: authHeaders,
        },
      );

      console.log(
        "Status Mercado Pago preapproval:",
        res.status,
      );

      if (!res.ok) {
        const responseText = await res.text();

        console.error(
          "Erro ao consultar preapproval:",
          responseText,
        );

        return new Response("OK", { status: 200 });
      }

      const subData = await res.json();

      const userId = subData?.external_reference;
      const mpStatus = subData?.status;
      const plan = subData?.metadata?.plan;

      if (!userId) {
        console.warn(
          "Preapproval sem external_reference:",
          subData,
        );

        return new Response("OK", { status: 200 });
      }

      const activeStatuses = [
        "authorized",
        "active",
        "trialing",
      ];

      const isActive = activeStatuses.includes(mpStatus);

      const now = new Date().toISOString();

      // ----------------------------------------------------------
      // Atualizar assinatura
      // ----------------------------------------------------------

      const { error: subscriptionError } =
        await adminClient
          .from("subscriptions")
          .upsert(
            {
              user_id: userId,
              status: mpStatus,
              provider: "mercadopago",
              provider_subscription_id: subData.id,
              updated_at: now,
            },
            {
              onConflict: "user_id",
            },
          );

      if (subscriptionError) {
        console.error(
          "Erro ao atualizar subscriptions:",
          subscriptionError,
        );
      }

      // ----------------------------------------------------------
      // Atualizar plano do usuário
      // ----------------------------------------------------------

      const profileUpdate: Record<string, string> = {};

      if (
        isActive &&
        (plan === "individual" || plan === "familia")
      ) {
        profileUpdate.plan = plan;
        profileUpdate.plan_started_at = now;
      } else if (!isActive) {
        profileUpdate.plan = "free";
      }

      if (Object.keys(profileUpdate).length > 0) {
        const { error: profileError } =
          await adminClient
            .from("profiles")
            .update(profileUpdate)
            .eq("user_id", userId);

        if (profileError) {
          console.error(
            "Erro ao atualizar profiles:",
            profileError,
          );
        }
      }

      return new Response("OK", { status: 200 });
    }

    // ============================================================
    // 6. COBRANÇA RECORRENTE DA ASSINATURA
    // subscription_authorized_payment
    // ============================================================

    if (topic === "subscription_authorized_payment") {
      const res = await fetch(
        `https://api.mercadopago.com/authorized_payments/${dataId}`,
        {
          headers: authHeaders,
        },
      );

      console.log(
        "Status Mercado Pago authorized payment:",
        res.status,
      );

      if (!res.ok) {
        const responseText = await res.text();

        console.error(
          "Erro ao consultar authorized payment:",
          responseText,
        );

        return new Response("OK", { status: 200 });
      }

      const authorizedPayment = await res.json();

      const userId =
        authorizedPayment?.external_reference;

      const paymentStatus =
        authorizedPayment?.payment?.status;

      console.log(
        "Authorized payment recebido:",
        {
          id: authorizedPayment?.id,
          preapproval_id:
            authorizedPayment?.preapproval_id,
          payment_id:
            authorizedPayment?.payment?.id,
          payment_status: paymentStatus,
        },
      );

      // ----------------------------------------------------------
      // Se cobrança foi aprovada, manter assinatura ativa
      // ----------------------------------------------------------

      if (
        userId &&
        paymentStatus === "approved"
      ) {
        const { error: subscriptionError } =
          await adminClient
            .from("subscriptions")
            .update({
              status: "active",
              updated_at: new Date().toISOString(),
            })
            .eq("user_id", userId);

        if (subscriptionError) {
          console.error(
            "Erro ao ativar assinatura pela cobrança recorrente:",
            subscriptionError,
          );
        }
      }

      return new Response("OK", { status: 200 });
    }

    // ============================================================
    // 7. EVENTO DE PAGAMENTO
    // payment
    // ============================================================

    if (topic === "payment") {
      const res = await fetch(
        `https://api.mercadopago.com/v1/payments/${dataId}`,
        {
          headers: authHeaders,
        },
      );

      console.log(
        "Status Mercado Pago payment:",
        res.status,
      );

      if (!res.ok) {
        const responseText = await res.text();

        console.error(
          "Erro ao consultar payment:",
          responseText,
        );

        return new Response("OK", { status: 200 });
      }

      const payment = await res.json();

      const userId = payment?.external_reference;
      const plan = payment?.metadata?.plan;

      console.log(
        "Pagamento Mercado Pago recebido:",
        {
          id: payment?.id,
          status: payment?.status,
          external_reference: userId,
          plan,
        },
      );

      if (!userId) {
        console.warn(
          "Payment sem external_reference:",
          payment,
        );

        return new Response("OK", { status: 200 });
      }

      // ==========================================================
      // PAGAMENTO APROVADO
      // ==========================================================

      if (payment.status === "approved") {
        const now = new Date().toISOString();

        // --------------------------------------------------------
        // Ativar assinatura
        // --------------------------------------------------------

        const { error: subscriptionError } =
          await adminClient
            .from("subscriptions")
            .update({
              status: "active",
              updated_at: now,
            })
            .eq("user_id", userId);

        if (subscriptionError) {
          console.error(
            "Erro ao ativar assinatura:",
            subscriptionError,
          );
        }

        // --------------------------------------------------------
        // Atualizar plano
        // --------------------------------------------------------

        if (
          plan === "individual" ||
          plan === "familia"
        ) {
          const { error: profileError } =
            await adminClient
              .from("profiles")
              .update({
                plan,
                plan_started_at: now,
              })
              .eq("user_id", userId);

          if (profileError) {
            console.error(
              "Erro ao atualizar plano:",
              profileError,
            );
          }
        }

        // --------------------------------------------------------
        // Registrar transação
        // UPSERT evita pagamento duplicado
        // --------------------------------------------------------

        const { error: transactionError } =
          await adminClient
            .from("payment_transactions")
            .upsert(
              {
                user_id: userId,
                provider: "mercadopago",
                provider_transaction_id:
                  String(payment.id),
                amount:
                  payment.transaction_amount,
                status:
                  payment.status,
                paid_at:
                  payment.date_approved,
              },
              {
                onConflict:
                  "provider_transaction_id",
              },
            );

        if (transactionError) {
          console.error(
            "Erro ao registrar pagamento:",
            transactionError,
          );
        } else {
          console.log(
            "Pagamento registrado com sucesso:",
            payment.id,
          );
        }
      }

      return new Response("OK", { status: 200 });
    }

    // ============================================================
    // 8. EVENTOS QUE NÃO UTILIZAMOS
    // ============================================================

    console.log(
      "Webhook ignorado pelo tipo:",
      topic,
    );

    return new Response(
      "Webhook ignorado.",
      { status: 200 },
    );
  } catch (error) {
    console.error(
      "Webhook Error:",
      error,
    );

    return new Response(
      "Internal Error",
      { status: 500 },
    );
  }
});