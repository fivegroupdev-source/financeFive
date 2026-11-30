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

    const queryParams = Array.from(
      url.searchParams.entries(),
    ).map(([key, value]) => [
      key,
      /token|secret|authorization/i.test(key)
        ? "[redacted]"
        : value,
    ]);

    const rawTopic =
      url.searchParams.get("type") ||
      url.searchParams.get("topic") ||
      body.type ||
      body.topic;

    const rawDataId =
      url.searchParams.get("data.id") ||
      url.searchParams.get("id") ||
      body.data?.id ||
      body.id;

    const topic = rawTopic?.trim().toLowerCase();
    const dataId = rawDataId?.trim();

    console.log("Webhook Mercado Pago recebido:", {
      queryParams,
      topic,
      dataId,
      topicSource: url.searchParams.has("type") ||
        url.searchParams.has("topic")
        ? "query"
        : body.type || body.topic
          ? "body"
          : "none",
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

    const recordWebhookError = async (
      errorType: string,
      message: string,
    ) => {
      const { error } = await adminClient
        .from("mercadopago_webhook_errors")
        .insert({
          topic,
          data_id: dataId,
          error_type: errorType,
          message,
        });

      if (error) {
        console.error("Erro ao persistir log do webhook:", error);
      }
    };

    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
    };

    const tokenEnvironment = accessToken.startsWith("APP_USR-")
      ? "production"
      : accessToken.startsWith("TEST-")
        ? "test"
        : "unknown";

    console.log("Ambiente do Access Token Mercado Pago:", {
      tokenEnvironment,
    });

    const fetchAuthorizedPayment = async (id: string) => {
      const retryDelays = [0];

      for (let attempt = 0; attempt < retryDelays.length; attempt++) {
        if (retryDelays[attempt] > 0) {
          await new Promise((resolve) =>
            setTimeout(resolve, retryDelays[attempt])
          );
        }

        const response = await fetch(
          `https://api.mercadopago.com/authorized_payments/${id}`,
          {
            headers: authHeaders,
          },
        );

        console.log("Status Mercado Pago authorized payment:", {
          status: response.status,
          attempt: attempt + 1,
          dataId: id,
        });

        if (response.status !== 404 || attempt === retryDelays.length - 1) {
          return response;
        }

        console.warn(
          "Authorized payment ainda não disponível; tentando novamente:",
          { dataId: id, nextAttempt: attempt + 2 },
        );
      }

      throw new Error("Falha inesperada ao consultar authorized payment");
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
    // FUNÇÃO AUXILIAR:
    // LOCALIZAR PLAN_ID QUANDO MERCADO PAGO NÃO DEVOLVER METADATA
    // ============================================================

    const findPlan = async (
      plan: string | undefined,
      planId: string | undefined,
      transactionAmount: number | undefined,
    ) => {
      // Se Mercado Pago já devolveu o plan_id, utilizamos diretamente.
      if (planId) {
        return {
          plan,
          planId,
        };
      }

      console.log(
        "plan_id ausente. Buscando plano no Supabase:",
        {
          plan,
          transactionAmount,
        },
      );

      let planQuery = adminClient
        .from("plans")
        .select("id, name, price")
        .eq("is_active", true);

      // Primeiro tenta localizar pelo nome.
      if (plan === "individual" || plan === "familia") {
        planQuery = planQuery.eq("name", plan);
      }

      // Caso o metadata.plan também não exista,
      // localizar pelo valor da assinatura.
      else if (transactionAmount != null) {
        planQuery = planQuery.eq(
          "price",
          transactionAmount,
        );
      }

      // Não temos informações suficientes.
      else {
        console.error(
          "Não há informações suficientes para identificar o plano.",
          {
            plan,
            transactionAmount,
          },
        );

        return null;
      }

      const {
        data: planData,
        error: planError,
      } = await planQuery.maybeSingle();

      if (planError) {
        console.error(
          "Erro ao localizar plano no Supabase:",
          planError,
        );

        return null;
      }

      if (!planData) {
        console.error(
          "Plano não encontrado no Supabase:",
          {
            plan,
            transactionAmount,
          },
        );

        return null;
      }

      console.log(
        "Plano localizado no Supabase:",
        {
          planId: planData.id,
          plan: planData.name,
          price: planData.price,
        },
      );

      return {
        plan: planData.name,
        planId: planData.id,
      };
    };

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

      let plan = subData?.metadata?.plan;
      let planId = subData?.metadata?.plan_id;

      const transactionAmount =
        subData?.auto_recurring?.transaction_amount;

      console.log(
        "Preapproval Mercado Pago recebido:",
        {
          id: subData?.id,
          userId,
          mpStatus,
          plan,
          planId,
          transactionAmount,
        },
      );

      if (!userId) {
        console.warn(
          "Preapproval sem external_reference:",
          subData,
        );

        return new Response("OK", { status: 200 });
      }

      // ----------------------------------------------------------
      // LOCALIZAR O PLAN_ID
      // ----------------------------------------------------------

      const resolvedPlan = await findPlan(
        plan,
        planId,
        transactionAmount,
      );

      if (!resolvedPlan) {
        console.error(
          "Não foi possível identificar o plano da assinatura.",
        );

        return new Response("OK", { status: 200 });
      }

      plan = resolvedPlan.plan;
      planId = resolvedPlan.planId;

      // ----------------------------------------------------------
      // CONVERTER STATUS MERCADO PAGO -> FINANCEFIVE
      // ----------------------------------------------------------

      const statusMap: Record<string, string> = {
        authorized: "active",
        active: "active",
        pending: "pending",
        paused: "past_due",
        cancelled: "canceled",
        canceled: "canceled",
      };

      const subscriptionStatus =
        statusMap[mpStatus] || "pending";

      const activeStatuses = [
        "authorized",
        "active",
        "trialing",
      ];

      const isActive = activeStatuses.includes(mpStatus);

      const now = new Date().toISOString();

      // ----------------------------------------------------------
      // ATUALIZAR ASSINATURA
      // ----------------------------------------------------------

      const { error: subscriptionError } =
        await adminClient
          .from("subscriptions")
          .upsert(
            {
  user_id: userId,
  plan_id: planId,
  price: transactionAmount,
  status: subscriptionStatus,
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

        return new Response("OK", { status: 200 });
      }

      console.log(
        "Assinatura sincronizada com sucesso:",
        {
          userId,
          planId,
          plan,
          status: subscriptionStatus,
        },
      );

      // ----------------------------------------------------------
      // ATUALIZAR PLANO DO USUÁRIO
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
      const res = await fetchAuthorizedPayment(dataId);

      if (!res.ok) {
        const responseText = await res.text();

        if (res.status === 404) {
          const { error: queueError } = await adminClient
            .from("mercadopago_authorized_payment_queue")
            .upsert(
              {
                authorized_payment_id: dataId,
                next_attempt_at: new Date(
                  Date.now() + 60_000,
                ).toISOString(),
                last_error: responseText,
              },
              { onConflict: "authorized_payment_id" },
            );

          if (queueError) {
            console.error(
              "Erro ao enfileirar authorized payment:",
              queueError,
            );
            await recordWebhookError(
              "queue_insert",
              queueError.message,
            );
          } else {
            console.warn(
              "Authorized payment enfileirado para retry:",
              { dataId },
            );
          }
        }

        console.error(
          "Erro ao consultar authorized payment:",
          responseText,
        );
        await recordWebhookError(
          `authorized_payment_http_${res.status}`,
          responseText,
        );

        return new Response("OK", { status: 200 });
      }

      const authorizedPayment = await res.json();

      const preapprovalId =
        authorizedPayment?.preapproval_id;

      const paymentId =
        authorizedPayment?.payment?.id;

      const paymentStatus =
        authorizedPayment?.payment?.status;

      console.log(
        "Authorized payment recebido:",
        {
          id: authorizedPayment?.id,
          preapproval_id: preapprovalId,
          payment_id: paymentId,
          payment_status: paymentStatus,
        },
      );

      // ----------------------------------------------------------
      // PRECISAMOS DO PREAPPROVAL_ID
      // ----------------------------------------------------------

      if (!preapprovalId) {
        console.error(
          "Authorized payment sem preapproval_id:",
          authorizedPayment,
        );

        return new Response("OK", { status: 200 });
      }

      const { data: foundSubscription, error: subscriptionLookupError } =
        await adminClient
          .from("subscriptions")
          .select("user_id, plan_id, provider_subscription_id")
          .eq("provider_subscription_id", preapprovalId)
          .maybeSingle();

      if (subscriptionLookupError) {
        console.error(
          "Erro ao localizar assinatura pelo preapprovalId:",
          subscriptionLookupError,
        );
        await recordWebhookError(
          "authorized_payment_subscription_lookup",
          subscriptionLookupError.message,
        );
        return new Response("OK", { status: 200 });
      }

      let subscription = foundSubscription;

      if (!subscription) {
        console.warn(
          "Assinatura não encontrada para authorized payment:",
          { preapprovalId },
        );
        const preapprovalResponse = await fetch(
          `https://api.mercadopago.com/preapproval/${preapprovalId}`,
          { headers: authHeaders },
        );

        if (preapprovalResponse.ok) {
          const preapproval = await preapprovalResponse.json();
          const userId = preapproval?.external_reference;
          const transactionAmount =
            preapproval?.auto_recurring?.transaction_amount;
          const resolvedPlan = await findPlan(
            preapproval?.metadata?.plan,
            preapproval?.metadata?.plan_id,
            transactionAmount,
          );

          if (userId && resolvedPlan) {
            const statusMap: Record<string, string> = {
              authorized: "active",
              active: "active",
              pending: "pending",
              paused: "past_due",
              cancelled: "canceled",
              canceled: "canceled",
            };
            const { data: syncedSubscription, error: syncError } =
              await adminClient
                .from("subscriptions")
                .upsert(
                  {
                    user_id: userId,
                    plan_id: resolvedPlan.planId,
                    price: transactionAmount,
                    status:
                      statusMap[preapproval?.status] || "pending",
                    provider: "mercadopago",
                    provider_subscription_id: preapprovalId,
                    updated_at: new Date().toISOString(),
                  },
                  { onConflict: "user_id" },
                )
                .select(
                  "user_id, plan_id, provider_subscription_id",
                )
                .single();

            if (!syncError && syncedSubscription) {
              subscription = syncedSubscription;
              console.log(
                "Assinatura criada por auto-sync do preapproval:",
                {
                  userId,
                  planId: resolvedPlan.planId,
                  preapprovalId,
                },
              );
            } else if (syncError) {
              console.error(
                "Erro ao criar assinatura por auto-sync:",
                syncError,
              );
            }
          }
        }

        if (!subscription) {
          const { error: queueError } = await adminClient
            .from("mercadopago_authorized_payment_queue")
            .upsert(
              {
                authorized_payment_id: dataId,
                preapproval_id: preapprovalId,
                next_attempt_at: new Date(
                  Date.now() + 60_000,
                ).toISOString(),
                last_error:
                  `Assinatura não encontrada para ${preapprovalId}`,
              },
              { onConflict: "authorized_payment_id" },
            );

          if (queueError) {
            console.error(
              "Erro ao enfileirar authorized payment pendente:",
              queueError,
            );
          }
          console.error(
            "Não foi possível criar a assinatura por auto-sync:",
            { preapprovalId },
          );
          await recordWebhookError(
            "authorized_payment_subscription_not_found",
            `Nenhuma assinatura vinculada ao preapprovalId ${preapprovalId}`,
          );
          return new Response("OK", { status: 200 });
        }
      }

      console.log(
        "Authorized payment processado como evento complementar:",
        {
          userId: subscription.user_id,
          planId: subscription.plan_id,
          preapprovalId,
          paymentId,
          paymentStatus,
        },
      );

      if (paymentId) {
        const { error: transactionError } = await adminClient
          .from("payment_transactions")
          .upsert(
            {
              user_id: subscription.user_id,
              plan_id: subscription.plan_id,
              provider: "mercadopago",
              provider_transaction_id: String(paymentId),
              amount: authorizedPayment?.payment?.transaction_amount,
              status: paymentStatus,
              status_detail:
                authorizedPayment?.payment?.status_detail,
              failure_reason:
                paymentStatus === "approved"
                  ? null
                  : authorizedPayment?.payment?.status_detail ||
                    paymentStatus,
              preapproval_id: preapprovalId,
              paid_at: authorizedPayment?.payment?.date_approved,
            },
            { onConflict: "provider_transaction_id" },
          );

        if (transactionError) {
          console.error(
            "Erro ao registrar authorized payment:",
            transactionError,
          );
        }
      }

      await adminClient
        .from("mercadopago_authorized_payment_queue")
        .update({
          processed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("authorized_payment_id", dataId);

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
        await recordWebhookError(
          `payment_http_${res.status}`,
          responseText,
        );

        return new Response("OK", { status: 200 });
      }

      const payment = await res.json();

      const userId = payment?.external_reference;
      const plan = payment?.metadata?.plan;
      const paymentPreapprovalId =
        payment?.preapproval_id ||
        payment?.metadata?.preapproval_id;

      console.log(
        "Pagamento Mercado Pago recebido:",
        {
          id: payment?.id,
          preapproval_id: paymentPreapprovalId,
          status_detail: payment?.status_detail,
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

      const { data: linkedSubscription } = paymentPreapprovalId
        ? await adminClient
            .from("subscriptions")
            .select("plan_id, provider_subscription_id")
            .eq("user_id", userId)
            .eq("provider", "mercadopago")
            .eq("provider_subscription_id", paymentPreapprovalId)
            .maybeSingle()
        : { data: null };
      const { data: activeSubscription } = linkedSubscription
        ? { data: null }
        : await adminClient
        .from("subscriptions")
        .select("plan_id, provider_subscription_id")
        .eq("user_id", userId)
        .eq("provider", "mercadopago")
        .neq("status", "canceled")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { data: latestSubscription } = activeSubscription
        ? { data: null }
        : await adminClient
            .from("subscriptions")
            .select("plan_id, provider_subscription_id")
            .eq("user_id", userId)
            .eq("provider", "mercadopago")
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
      const preapprovalId =
        paymentPreapprovalId ||
        linkedSubscription?.provider_subscription_id ||
        activeSubscription?.provider_subscription_id ||
        latestSubscription?.provider_subscription_id ||
        null;
      const planId =
        linkedSubscription?.plan_id ||
        activeSubscription?.plan_id ||
        latestSubscription?.plan_id ||
        null;

      console.log("Pagamento reconciliado:", {
        paymentId: payment.id,
        userId,
        planId,
        preapprovalId,
        receivedPlan: plan,
      });
      const failureReason =
        payment.status === "approved"
          ? null
          : payment.status_detail || payment.status || "unknown";

      const { error: transactionError } =
        await adminClient
          .from("payment_transactions")
          .upsert(
            {
              user_id: userId,
              plan_id: planId,
              provider: "mercadopago",
              provider_transaction_id: String(payment.id),
              amount: payment.transaction_amount,
              status: payment.status,
              status_detail: payment.status_detail,
              failure_reason: failureReason,
              preapproval_id: preapprovalId,
              paid_at: payment.date_approved,
            },
            {
              onConflict: "provider_transaction_id",
            },
          );

      if (transactionError) {
        console.error(
          "Erro ao registrar resultado do pagamento:",
          transactionError,
        );
      }

      // Pagamentos aprovados ativam a assinatura e o plano.
      if (payment.status === "approved") {

        console.log(
          "Pagamento aprovado registrado com sucesso:",
          payment.id,
        );
      } else if (
        payment.status === "rejected" ||
        payment.status === "cancelled" ||
        payment.status === "cancelled_by_user"
      ) {
        console.warn(
          "Pagamento Mercado Pago recusado:",
          {
            paymentId: payment.id,
            userId,
            status: payment.status,
            statusDetail: payment.status_detail,
            failureReason,
          },
        );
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