import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Save, Check, UserRound, Mail, Cake, CreditCard, Sparkles, Ban, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { getSubscriptionAccessInfo } from "@/lib/subscriptionStatus";
import DependentsSection from "./DependentsSection";

type EarnedAvatar = { id: string; name: string; image_url: string | null };

const getErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Não foi possível concluir a operação.";

const ProfileTab = () => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user!.id)
      .single();
    if (error) throw error;
    return data;
    },
    enabled: !!user,
  });

  const { data: userRole } = useQuery({
    queryKey: ["user-role", user?.id],
    queryFn: async () => {
      const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user!.id)
      .maybeSingle();
    return data?.role || "responsible";
    },
    enabled: !!user,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["profile-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plans")
        .select("id, name, price")
        .eq("period", "monthly")
        .eq("is_active", true);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: subscription } = useQuery({
    queryKey: ["profile-subscription", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscriptions")
        .select(
          "status, plan_id, trial_ends_at, current_period_end, canceled_at, provider",
        )
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: earnedAvatars = [] } = useQuery({
    queryKey: ["earned-avatars", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_avatars")
        .select("avatar_id, avatars(id, name, image_url)")
        .eq("user_id", user!.id);
      return (data || [])
        .map((ua: { avatars: EarnedAvatar | null }) => ua.avatars)
        .filter((avatar): avatar is EarnedAvatar => Boolean(avatar));
    },
    enabled: !!user,
  });

  const [form, setForm] = useState({ full_name: "", date_of_birth: "" });

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name || "",
        date_of_birth: profile.date_of_birth || "",
      });
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: form.full_name,
          date_of_birth: form.date_of_birth,
        })
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast({ title: "Perfil atualizado!" });
    },
    onError: (e: unknown) =>
      toast({ title: getErrorMessage(e), variant: "destructive" }),
  });

  const upgradeMutation = useMutation({
    mutationFn: async (newPlan: "individual" | "familia") => {
      // Asaas em vez de Mercado Pago: o MP tem toda cobrança real recusada
      // pelo antifraude da conta hoje, então testar o fluxo ponta a ponta
      // pela UI só funciona pelo Asaas. Mesmo contrato de sempre ({ plan } →
      // { url }), então a troca é só o nome da function. ASAAS_ENV continua
      // apontando pro Sandbox por padrão — não fica cobrando de verdade.
      const { data, error } = await supabase.functions.invoke(
        "create-asaas-checkout",
        {
          body: { plan: newPlan },
        },
      );
      if (error) {
        let message = error.message;
        const response = (error as { context?: Response }).context;

        if (response) {
          try {
            const body = await response.clone().json();
            if (typeof body?.error === "string") message = body.error;
          } catch {
            // Keep the SDK error when the function response is not JSON.
          }
        }

        throw new Error(message);
      }

      if (!data?.url) {
        throw new Error("Não foi possível iniciar o checkout.");
      }
      // Guarda a aba atual pra voltar aqui (em vez de cair na aba padrão)
      // quando o gateway redirecionar de volta pro app.
      localStorage.setItem("ff_return_tab", "profile");
      window.location.assign(data.url);
    },
    onError: (e: unknown) =>
      toast({ title: getErrorMessage(e), variant: "destructive" }),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "delete-account",
        {},
      );
      if (error) {
        let message = error.message;
        const response = (error as { context?: Response }).context;
        if (response) {
          try {
            const body = await response.clone().json();
            if (typeof body?.error === "string") message = body.error;
          } catch {
            // mantém a mensagem do SDK se a resposta não vier em JSON
          }
        }
        throw new Error(message);
      }
      return data;
    },
    onSuccess: async () => {
      toast({ title: "Conta excluída. Sentiremos sua falta!" });
      await signOut();
      navigate("/");
    },
    onError: (e: unknown) =>
      toast({ title: getErrorMessage(e), variant: "destructive" }),
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "cancel-asaas-subscription",
        {},
      );
      if (error) {
        let message = error.message;
        const response = (error as { context?: Response }).context;
        if (response) {
          try {
            const body = await response.clone().json();
            if (typeof body?.error === "string") message = body.error;
          } catch {
            // mantém a mensagem do SDK se a resposta não vier em JSON
          }
        }
        throw new Error(message);
      }
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile-subscription", user?.id] });
      qc.invalidateQueries({ queryKey: ["user-premium-access", user?.id] });
      toast({ title: "Assinatura cancelada." });
    },
    onError: (e: unknown) =>
      toast({ title: getErrorMessage(e), variant: "destructive" }),
  });

  const avatarMutation = useMutation({
    mutationFn: async (avatarUrl: string | null) => {
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast({ title: "Avatar atualizado!" });
    },
    onError: (e: unknown) =>
      toast({ title: getErrorMessage(e), variant: "destructive" }),
  });

  if (isLoading) return <p className="text-muted-foreground">Carregando...</p>;
  if (!profile) return <p className="text-muted-foreground">Não foi possível carregar seu perfil. Tente recarregar a página.</p>;

  // Sem plano Free: todo cadastro é pago (com 30 dias de teste grátis).
  // "individual" cobre também quem ainda não tem plan_id resolvido.
  const planLabels: Record<string, string> = {
    individual: "Individual — R$ 25,90/mês",
  };

  plans.forEach((plan) => {
    const planName = plan.name?.toLowerCase();
    if (planName === "individual" || planName === "familia") {
      const label = planName === "familia" ? "Família" : "Individual";
      planLabels[planName] = `${label} — R$ ${Number(plan.price).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
      })}/mês`;
    }
  });

  const currentPlan =
    plans.find((p) => p.id === subscription?.plan_id)?.name?.toLowerCase() ||
    "individual";

  const access = getSubscriptionAccessInfo(subscription);

  const trialDaysLeft = access.trialEndsAt
    ? Math.max(
        0,
        Math.ceil((access.trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
      )
    : 0;

  const formatDate = (date: Date | null) =>
    date
      ? date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })
      : null;

  // Prioridade de exibição: assinatura ativa > cancelada mas ainda dentro do
  // período pago > em teste grátis > sem nada. A mesma regra de acesso
  // (getSubscriptionAccessInfo) decide o que libera funcionalidade em
  // usePremiumAccess; aqui só decide o que MOSTRAR pro usuário.
  type SubscriptionBadge = {
    label: string;
    detail: string | null;
    tone: "active" | "trial" | "canceled" | "none";
  };

  // past_due: cobrança de renovação recusada (cartão negado, boleto/pix
  // vencido) — o webhook do Asaas já cortou o acesso na hora (regra "sem
  // carência"). Trata como uma variação de "precisa reativar", igual a
  // cancelado, mas com rótulo/mensagem que deixam claro que não foi a
  // pessoa quem cancelou.
  const isPastDue = subscription?.status === "past_due";

  const subscriptionBadge: SubscriptionBadge = subscription?.status === "active"
    ? { label: "Ativo", detail: null, tone: "active" }
    : isPastDue
      ? {
          label: "Pagamento recusado",
          detail: "A última cobrança não foi aprovada. Assine de novo pra recuperar o acesso.",
          tone: "canceled",
        }
      : access.isCanceledButWithinPeriod
        ? {
            label: "Cancelado",
            detail: `Acesso garantido até ${formatDate(access.currentPeriodEnd)}`,
            tone: "canceled",
          }
        : access.isTrialActive
          ? {
              label: "Teste grátis",
              detail: `${trialDaysLeft} dia${trialDaysLeft !== 1 ? "s" : ""} restante${trialDaysLeft !== 1 ? "s" : ""}`,
              tone: "trial",
            }
          : { label: "Sem assinatura ativa", detail: null, tone: "none" };

  const canCancel =
    !!subscription &&
    subscription.status !== "canceled" &&
    subscription.status !== "past_due" &&
    (subscriptionBadge.tone === "active" || subscriptionBadge.tone === "trial");

  // Cancelou (ou teve pagamento recusado): o botão do plano que ele tinha
  // vira a chamada principal pra reativar (mesmo plano, novo checkout); o
  // outro plano vira "Assinar", não "Trocar" (não tem assinatura ativa pra
  // trocar).
  const isCanceled = subscription?.status === "canceled" || isPastDue;

  // Faltava um caso: status "pending" (nunca chegou a pagar) com o trial já
  // vencido. Antes só `isCanceled` decidia entre "Renovar/Assinar" e
  // "Plano X ativo" — alguém nesse estado (sem trial, sem nunca ter
  // assinado) caía no ramo "ativo" por engano, mesmo aparecendo "Sem
  // assinatura ativa" no card logo acima. `needsToSubscribe` cobre os dois
  // casos que realmente significam "essa pessoa precisa assinar".
  const needsToSubscribe =
    isCanceled || (subscription?.status === "pending" && !access.isTrialActive);

  const planButtonLabel = (planValue: "individual" | "familia") => {
    const planName = planValue === "familia" ? "Família" : "Individual";
    const isCurrent = currentPlan === planValue;
    if (needsToSubscribe) {
      return isCurrent ? `Renovar — ${planName}` : `Assinar ${planName}`;
    }
    return isCurrent ? `Plano ${planName} ativo` : `Trocar para ${planName}`;
  };

  return (
    <div className="space-y-6" data-tour="profile-section">
      <div className="rounded-3xl border border-[#D8E5FF] bg-gradient-to-r from-[#0F2A5F] via-[#1F56B8] to-[#5E93E9] p-6 text-white shadow-[0_18px_45px_rgba(12,33,77,0.35)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Avatar atual"
                className="h-16 w-16 rounded-full border-2 border-[#E7C86D] object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#E7C86D] bg-white/15 text-xl font-bold">
                {(profile?.full_name || "?")[0]?.toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-xl font-display font-bold text-[#FFE8A8]">
                Meu Perfil
              </h2>
              <p className="text-sm text-[#D9E8FF]">
                Gerencie seus dados, escolha seu avatar e evolua seu plano.
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs text-[#EAF2FF]">
            Plano atual:{" "}
            <span className="font-semibold text-[#FFE8A8]">
              {planLabels[currentPlan]}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#D6E2FA] bg-white p-6 shadow-[0_10px_24px_rgba(21,55,114,0.08)]">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#163975]">
              Assinatura
            </h3>
            <p className="mt-0.5 text-xs text-[#5C6F95]">
              Veja seu plano, troque quando quiser ou cancele a renovação automática.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              subscriptionBadge.tone === "active"
                ? "bg-[#E4F7EC] text-[#1B7A43]"
                : subscriptionBadge.tone === "trial"
                  ? "bg-[#FFF3D6] text-[#8A6A00]"
                  : subscriptionBadge.tone === "canceled"
                    ? "bg-[#FFE9E0] text-[#B14A16]"
                    : "bg-[#EEF3FF] text-[#6A7EA5]"
            }`}
          >
            {subscriptionBadge.tone === "trial" && <Sparkles className="h-3 w-3" />}
            {subscriptionBadge.label}
          </span>
        </div>

        <div className="mb-4 rounded-lg border border-[#D5E0F4] bg-[#F7FAFF] px-4 py-3">
          <p className="text-sm text-[#5C6F95]">
            Plano:{" "}
            <span className="font-semibold text-[#163975]">
              {planLabels[currentPlan]}
            </span>
          </p>
          {subscriptionBadge.detail && (
            <p className="mt-1 text-xs text-[#5C6F95]">{subscriptionBadge.detail}</p>
          )}
          {subscriptionBadge.tone === "trial" && (
            <p className="mt-1 text-xs text-[#5C6F95]">
              Cobrança automática só começa quando o teste terminar.
            </p>
          )}
          {needsToSubscribe && (
            <p className="mt-1 text-xs text-[#5C6F95]">
              Renove pra manter seu acesso sem interrupção.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => upgradeMutation.mutate("individual")}
            disabled={
              upgradeMutation.isPending ||
              (!needsToSubscribe && currentPlan === "individual")
            }
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
              currentPlan === "individual" && needsToSubscribe
                ? "border-[#1F56B8] bg-[#1F56B8] text-white hover:bg-[#19489D]"
                : currentPlan === "individual"
                  ? "border-[#D5E0F4] bg-[#EEF4FF] text-[#6A7EA5]"
                  : "border-[#D5E0F4] bg-white text-[#1F56B8] hover:bg-[#EEF4FF]"
            }`}
          >
            <CreditCard className="h-4 w-4" />
            {planButtonLabel("individual")}
          </button>
          <button
            type="button"
            onClick={() => upgradeMutation.mutate("familia")}
            disabled={
              upgradeMutation.isPending ||
              (!needsToSubscribe && currentPlan === "familia")
            }
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
              currentPlan === "familia" && needsToSubscribe
                ? "border-[#1F56B8] bg-[#1F56B8] text-white hover:bg-[#19489D]"
                : currentPlan === "familia"
                  ? "border-[#E1C06A] bg-[#F6E7AE] text-[#6F5200]"
                  : "border-[#E1C06A] bg-[#E7C86D] text-[#10264F] hover:bg-[#F2D88E]"
            }`}
          >
            <CreditCard className="h-4 w-4" />
            {planButtonLabel("familia")}
          </button>

          {canCancel && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  disabled={cancelMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg border border-transparent px-4 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                >
                  <Ban className="h-4 w-4" />
                  Cancelar assinatura
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancelar assinatura?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {subscriptionBadge.tone === "trial"
                      ? "Você continua com acesso até o fim do teste grátis. Depois disso, nenhuma cobrança será feita."
                      : "Você continua com acesso até o fim do período que já pagou. Depois disso, o acesso premium é encerrado e nenhuma nova cobrança é feita."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Voltar</AlertDialogCancel>
                  <AlertDialogAction onClick={() => cancelMutation.mutate()}>
                    Confirmar cancelamento
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#D6E2FA] bg-white p-6 shadow-[0_10px_24px_rgba(21,55,114,0.08)]">
            <label className="mb-3 block text-sm font-semibold text-[#163975]">
              Meu Avatar
            </label>
            <p className="mb-4 text-xs text-[#5C6F95]">
              Selecione um avatar conquistado para representar seu perfil.
            </p>

            {earnedAvatars.length > 0 ? (
              <div className="grid grid-cols-5 gap-3 sm:grid-cols-6">
                {earnedAvatars.map((avatar: EarnedAvatar) => {
                  const isSelected = profile?.avatar_url === avatar.image_url;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => avatarMutation.mutate(avatar.image_url)}
                      disabled={avatarMutation.isPending}
                      className={`relative overflow-hidden rounded-full border-2 transition-all ${
                        isSelected
                          ? "border-[#E7C86D] ring-2 ring-[#E7C86D]/40"
                          : "border-[#D2DDF3] hover:border-[#1F56B8]/60"
                      }`}
                      title={avatar.name}
                    >
                      {avatar.image_url ? (
                        <img
                          src={avatar.image_url}
                          alt={avatar.name}
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center bg-primary/10 text-xs font-bold text-primary">
                          AV
                        </div>
                      )}
                      {isSelected && (
                        <div className="absolute inset-0 flex items-center justify-center bg-[#1F56B8]/25">
                          <Check className="h-5 w-5 text-[#FFE8A8]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Você ainda não conquistou nenhum avatar. Jogue o Quiz para
                desbloquear.
              </p>
            )}

            {profile?.avatar_url && (
              <button
                type="button"
                onClick={() => avatarMutation.mutate(null)}
                disabled={avatarMutation.isPending}
                className="mt-4 text-xs text-[#5C6F95] transition-colors hover:text-destructive"
              >
                Remover avatar
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="rounded-2xl border border-[#D6E2FA] bg-gradient-to-b from-[#F7FAFF] to-[#EFF4FF] p-6 shadow-[0_10px_24px_rgba(21,55,114,0.08)]"
        > 
          <h3 className="mb-1 text-base font-semibold text-[#163975]">
            Dados pessoais
          </h3>
          <p className="mb-5 text-xs text-[#5C6F95]">
            Atualize seu nome e data de nascimento.
          </p>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#163975]">
                Nome completo
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B84B6]" />
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, full_name: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#C8D8FA] bg-white py-3 pl-10 pr-4 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#163975]">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B84B6]" />
                <input
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="w-full cursor-not-allowed rounded-lg border border-[#D5E0F4] bg-[#EEF3FF] py-3 pl-10 pr-4 text-sm text-[#6A7EA5]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#163975]">
                Data de nascimento
              </label>
              <div className="relative">
                <Cake className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B84B6]" />
                <input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, date_of_birth: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#C8D8FA] bg-white py-3 pl-10 pr-4 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30"
                />
              </div>
            </div>

          </div>

          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1F56B8] px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-[#19489D] active:scale-[0.98] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {updateMutation.isPending ? "Salvando..." : "Salvar alterações"}
          </button>
        </form>
      </div>

      {currentPlan === "familia" && userRole !== "minor" && (
        <DependentsSection />
      )}

      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
        <h3 className="text-sm font-semibold text-destructive">Excluir conta</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Isso apaga permanentemente sua conta e todos os seus dados (progresso, conquistas,
          investimentos simulados, metas e histórico de pagamento). Não pode ser desfeito.
        </p>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              type="button"
              disabled={deleteAccountMutation.isPending}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-destructive/40 px-4 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Excluir minha conta
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir sua conta permanentemente?</AlertDialogTitle>
              <AlertDialogDescription>
                Essa ação não pode ser desfeita. Todos os seus dados serão apagados e, se você
                tiver uma assinatura ativa, ela será cancelada automaticamente.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Voltar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => deleteAccountMutation.mutate()}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Sim, excluir permanentemente
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
};

export default ProfileTab;
