// Lógica de acesso premium, centralizada aqui pra não duplicar entre
// usePremiumAccess (decide se libera funcionalidade) e telas que só querem
// mostrar o status da assinatura (ex.: ProfileTab). Espelha a regra de
// negócio combinada: trial vigente OU assinatura ativa OU cancelada mas
// ainda dentro do período já pago mantêm acesso.

export interface SubscriptionAccessRow {
  status?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
}

export interface SubscriptionAccessInfo {
  isTrialActive: boolean;
  isSubscriptionActive: boolean;
  isCanceledButWithinPeriod: boolean;
  hasAccess: boolean;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
}

export function getSubscriptionAccessInfo(
  subscription: SubscriptionAccessRow | null | undefined,
): SubscriptionAccessInfo {
  const now = new Date();
  const trialEndsAt = subscription?.trial_ends_at
    ? new Date(subscription.trial_ends_at)
    : null;
  const currentPeriodEnd = subscription?.current_period_end
    ? new Date(subscription.current_period_end)
    : null;

  const isTrialActive = trialEndsAt ? trialEndsAt > now : false;
  const isSubscriptionActive = subscription?.status === "active";
  // Cancelamento não revoga acesso na hora: usuário pago que cancela
  // continua premium até o fim do período que já pagou.
  const isCanceledButWithinPeriod =
    subscription?.status === "canceled" && currentPeriodEnd
      ? currentPeriodEnd > now
      : false;

  return {
    isTrialActive,
    isSubscriptionActive,
    isCanceledButWithinPeriod,
    hasAccess: isTrialActive || isSubscriptionActive || isCanceledButWithinPeriod,
    trialEndsAt,
    currentPeriodEnd,
  };
}
