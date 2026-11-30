import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Target, TrendingUp, Wallet, AlertCircle, CheckCircle2, Trophy } from "lucide-react";
import FinancialGoals from "./FinancialGoals";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";

interface IndependenceTabProps {
  showValues: boolean;
}

const MONTHLY_RATE = 0.008; // 0.8% a.m.

const IndependenceTab = ({ showValues }: IndependenceTabProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [desiredIncome, setDesiredIncome] = useState<string>("");
  const [monthlySalary, setMonthlySalary] = useState<string>("");

  const { data: fixedIncome } = useQuery({
    queryKey: ["fi-independence", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("fixed_income_investments")
        .select("amount")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: transactions } = useQuery({
    queryKey: ["transactions-independence", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("transactions")
        .select("amount, type")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: independenceAvatars } = useQuery({
    queryKey: ["independence-avatars"],
    queryFn: async () => {
      const { data } = await supabase
        .from("avatars")
        .select("*")
        .eq("group_type", "independence")
        .eq("is_active", true)
        .order("min_goals_achieved" as any);
      return (data || []) as any[];
    },
  });

  const { data: earnedAvatarIds } = useQuery({
    queryKey: ["earned-independence-avatars", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_avatars")
        .select("avatar_id")
        .eq("user_id", user!.id);
      return (data || []).map((d) => d.avatar_id);
    },
    enabled: !!user,
  });

  const { data: goals } = useQuery({
    queryKey: ["financial-goals-if", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("financial_goals")
        .select("*")
        .eq("user_id", user!.id)
        .eq("period", "mensal")
        .eq("is_active", true);
      return data || [];
    },
    enabled: !!user,
  });

  // Count how many distinct months have ALL monthly goals achieved
  const monthlyGoalsAchievedCount = useMemo(() => {
    if (!goals || goals.length === 0 || !transactions) return 0;
    // For "poupar" type goals, check savings per month
    const now = new Date();
    let achievedMonths = 0;
    // Check last 12 months
    for (let i = 0; i < 12; i++) {
      const checkDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const month = checkDate.getMonth();
      const year = checkDate.getFullYear();
      
      const allGoalsMet = goals.every((goal: any) => {
        if (goal.goal_type === "poupar") {
          const savings = (transactions || []).reduce((acc: number, t: any) => {
            const td = new Date(t.transaction_date);
            if (td.getMonth() !== month || td.getFullYear() !== year) return acc;
            return t.type === "income" ? acc + Number(t.amount) : acc - Number(t.amount);
          }, 0);
          return savings >= Number(goal.target_value);
        }
        return false;
      });
      if (allGoalsMet) achievedMonths++;
    }
    return achievedMonths;
  }, [goals, transactions]);

  // Award independence avatars based on goals achieved
  useEffect(() => {
    if (!user || !independenceAvatars || !earnedAvatarIds || monthlyGoalsAchievedCount <= 0) return;
    const newAvatars = independenceAvatars.filter(
      (a: any) => a.min_goals_achieved && monthlyGoalsAchievedCount >= Number(a.min_goals_achieved) && !earnedAvatarIds.includes(a.id)
    );
    if (newAvatars.length === 0) return;
    (async () => {
      for (const avatar of newAvatars) {
        await supabase.from("user_avatars").insert({ user_id: user.id, avatar_id: avatar.id });
      }
      qc.invalidateQueries({ queryKey: ["earned-independence-avatars"] });
      toast({ title: `🏆 Conquista desbloqueada: ${newAvatars.map((a: any) => a.name).join(", ")}` });
    })();
  }, [user, independenceAvatars, earnedAvatarIds, monthlyGoalsAchievedCount]);
  const totalFixedIncome = useMemo(
    () => (fixedIncome || []).reduce((s, i) => s + Number(i.amount), 0),
    [fixedIncome]
  );

  const financeBalance = useMemo(() => {
    if (!transactions) return 0;
    return transactions.reduce((s, t) => {
      return t.type === "income" ? s + Number(t.amount) : s - Number(t.amount);
    }, 0);
  }, [transactions]);

  const totalAssets = totalFixedIncome + Math.max(financeBalance, 0);

  const desiredValue = parseFloat(desiredIncome) || 0;
  const salaryValue = parseFloat(monthlySalary) || 0;
  const suggestedMonthlySavings = salaryValue * 0.1;
  const requiredCapital = desiredValue > 0 ? desiredValue / MONTHLY_RATE : 0;
  const remaining = Math.max(requiredCapital - totalAssets, 0);
  const progress = requiredCapital > 0 ? Math.min((totalAssets / requiredCapital) * 100, 100) : 0;
  const achieved = requiredCapital > 0 && totalAssets >= requiredCapital;

  // Calcula meses para atingir a meta com juros compostos: FV = PV * (1+r)^n => n = ln(FV/PV) / ln(1+r)
  const calcMonths = (annualRate: number): number | null => {
    if (totalAssets <= 0 || requiredCapital <= 0 || totalAssets >= requiredCapital) return 0;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    if (monthlyRate <= 0) return null;
    const months = Math.log(requiredCapital / totalAssets) / Math.log(1 + monthlyRate);
    return Math.ceil(months);
  };

  const formatMonths = (months: number | null): string => {
    if (months === null) return "—";
    if (months === 0) return "Meta atingida!";
    const years = Math.floor(months / 12);
    const m = months % 12;
    if (years === 0) return `${m} ${m === 1 ? "mês" : "meses"}`;
    if (m === 0) return `${years} ${years === 1 ? "ano" : "anos"}`;
    return `${years}a ${m}m`;
  };

  const fixedIncomeAnnual = Math.pow(1 + MONTHLY_RATE, 12) - 1;

  const fmt = (v: number) =>
    showValues
      ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : "R$ •••••";

  const calcOneYearFutureValue = (monthlyContribution: number, annualRate: number) => {
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    if (monthlyRate <= 0) return monthlyContribution * 12;
    return monthlyContribution * ((Math.pow(1 + monthlyRate, 12) - 1) / monthlyRate);
  };

  const monthlyExample = 200;
  const oneYearInvested = monthlyExample * 12;
  const fixedIncomeOneYear = calcOneYearFutureValue(monthlyExample, fixedIncomeAnnual);
  const fixedIncomeGain = fixedIncomeOneYear - oneYearInvested;

  const estimateMonthsWithContribution = (
    targetCapital: number,
    initialCapital: number,
    monthlyContribution: number,
    annualRate: number
  ): number | null => {
    if (targetCapital <= 0) return 0;
    if (initialCapital >= targetCapital) return 0;
    if (monthlyContribution <= 0 && initialCapital <= 0) return null;

    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    let capital = Math.max(initialCapital, 0);

    for (let months = 1; months <= 600; months++) {
      capital = capital * (1 + monthlyRate) + monthlyContribution;
      if (capital >= targetCapital) return months;
    }

    return null;
  };

  const monthsWithSavingsPlan = estimateMonthsWithContribution(
    requiredCapital,
    totalAssets,
    suggestedMonthlySavings,
    fixedIncomeAnnual
  );

  return (
    <div className="space-y-6" data-tour="independence-section">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-primary/10">
          <Target className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h2 className="text-xl font-display font-bold text-foreground">
            Independência Financeira
          </h2>
          <p className="text-sm text-muted-foreground">
            Seu painel bancário de evolução: invista com estratégia e guarde com disciplina para viver de renda.
          </p>
        </div>
      </div>

      <Card className="border-[#C8D8FA] bg-gradient-to-r from-[#EEF4FF] via-[#F8FBFF] to-[#EEF4FF]">
        <CardHeader className="pb-3">
          <CardTitle className="text-base text-[#163975]">Quanto deseja de renda mensal?</CardTitle>
          <p className="text-xs text-[#5C6F95]">
            Defina sua renda-alvo e transforme esse valor no seu compromisso mensal com aportes e crescimento patrimonial.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
              R$
            </span>
            <Input
              type="number"
              placeholder="Ex: 5000"
              value={desiredIncome}
              onChange={(e) => setDesiredIncome(e.target.value)}
              className="pl-10 text-lg font-semibold"
              min={0}
            />
          </div>
          {desiredValue > 0 && (
            <div className="rounded-lg border border-[#D7E3FA] bg-white px-3 py-2">
              <p className="text-sm font-semibold text-[#163975]">
                Meta escolhida: {fmt(desiredValue)} por mês
              </p>
              <p className="mt-1 text-xs text-[#5C6F95]">
                Excelente decisão. Com consistência, sua meta deixa de ser desejo e passa a ser um plano financeiro real.
              </p>
            </div>
          )}

          <div className="rounded-xl border border-[#D7E3FA] bg-white p-3">
            <p className="text-xs text-[#5C6F95]">Exemplo: guardando R$ 200/mês com rendimento definido pela taxa do banco (1 ano)</p>
            <p className="text-base font-bold text-[#163975]">Total: {fmt(fixedIncomeOneYear)}</p>
            <p className="text-xs text-[#5C6F95]">Valor aportado no ano: {fmt(oneYearInvested)}</p>
            <p className="text-xs text-[#5C6F95]">Rendimento estimado: {fmt(fixedIncomeGain)}</p>
          </div>

          <p className="text-xs text-muted-foreground mt-2">
            Considerando rendimento de acordo com a taxa definida pelo banco em renda fixa
          </p>
        </CardContent>
      </Card>

      <Card className="border-[#C8D8FA] bg-gradient-to-r from-[#EEF4FF] via-[#F7FAFF] to-[#EEF4FF]">
        <CardHeader className="pb-3">
          <CardTitle className="text-base text-[#163975]">Plano Intuitivo: aprender, investir e poupar 10%</CardTitle>
          <p className="text-xs text-[#5C6F95]">
            Informe seu salário e acompanhe uma estratégia prática para fortalecer sua reserva e acelerar sua independência.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5C6F95] text-sm">R$</span>
            <Input
              type="number"
              placeholder="Seu salário mensal"
              value={monthlySalary}
              onChange={(e) => setMonthlySalary(e.target.value)}
              className="pl-10 text-base font-semibold border-[#C8D8FA]"
              min={0}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#D7E3FA] bg-white p-3">
              <p className="text-xs text-[#5C6F95]">Renda mensal</p>
              <p className="text-base font-bold text-[#163975]">{fmt(suggestedMonthlySavings)}</p>
            </div>
            <div className="rounded-xl border border-[#D7E3FA] bg-white p-3">
              <p className="text-xs text-[#5C6F95]">Foco principal</p>
              <p className="text-sm font-semibold text-[#163975]">Aporte automático e constância</p>
            </div>
            <div className="rounded-xl border border-[#D7E3FA] bg-white p-3">
              <p className="text-xs text-[#5C6F95]">Efeito esperado</p>
              <p className="text-sm font-semibold text-[#163975]">Seu patrimônio cresce com juros compostos</p>
            </div>
          </div>

          {desiredValue > 0 && salaryValue > 0 && (
            <div className="rounded-xl border border-[#BFD3FA] bg-[#F3F8FF] p-3">
              <p className="text-sm font-semibold text-[#163975]">Previsão com disciplina de 10%</p>
              <p className="text-xs text-[#5C6F95] mt-1">
                Guardando {fmt(suggestedMonthlySavings)} por mês e investindo com rendimento definido pela taxa do banco, sua meta pode ser alcançada em {showValues ? formatMonths(monthsWithSavingsPlan) : "•••"}.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {desiredValue > 0 && (
        <div className="space-y-4 animate-fade-in">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Capital necessário</span>
                <span className="text-lg font-bold text-foreground">{fmt(requiredCapital)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Patrimônio atual</span>
                <span className="text-lg font-semibold text-primary">{fmt(totalAssets)}</span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Progresso</span>
                  <span className="font-medium text-foreground">
                    {showValues ? `${progress.toFixed(1)}%` : "•••%"}
                  </span>
                </div>
                <Progress value={showValues ? progress : 0} className="h-3" />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border">
                {achieved ? (
                  <div className="flex items-center gap-2 text-primary">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-semibold text-sm">Meta atingida! 🎉</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-destructive">
                    <AlertCircle className="w-5 h-5" />
                    <span className="text-sm font-medium">Ainda falta</span>
                  </div>
                )}
                <span className={`text-lg font-bold ${achieved ? "text-primary" : "text-destructive"}`}>
                  {fmt(remaining)}
                </span>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="pt-4 pb-4 flex items-center gap-3">
                <TrendingUp className="w-5 h-5 text-primary shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Renda Fixa</p>
                  <p className="font-semibold text-sm text-foreground">{fmt(totalFixedIncome)}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4 flex items-center gap-3">
                <Wallet className="w-5 h-5 text-primary shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Saldo Finanças</p>
                  <p className="font-semibold text-sm text-foreground">
                    {fmt(Math.max(financeBalance, 0))}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Estimativa de prazo com rendimento fixo */}
          {!achieved && totalAssets > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Estimativa de prazo</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Considerando que todo seu patrimônio ({fmt(totalAssets)}) rende conforme a taxa definida pelo banco:
                </p>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                  <span className="font-semibold text-sm text-foreground">Prazo estimado até a meta</span>
                  <span className="font-bold text-sm text-foreground">
                    {showValues ? formatMonths(calcMonths(fixedIncomeAnnual)) : "•••"}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground pt-1">
                  * Projeção informativa com juros compostos e taxa definida pelo banco, sem aportes adicionais.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Conquistas de IF */}
      {independenceAvatars && independenceAvatars.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-5 h-5 text-primary" />
              Conquistas de IF
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Metas mensais atingidas: <span className="font-semibold text-foreground">{monthlyGoalsAchievedCount}</span>
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {independenceAvatars.map((a: any) => {
              const earned = earnedAvatarIds?.includes(a.id);
              return (
                <div key={a.id} className={`flex items-center gap-3 py-2 px-3 rounded-lg ${earned ? "bg-primary/10" : "bg-muted/50 opacity-50"}`}>
                  {a.image_url ? (
                    <img src={a.image_url} alt={a.name} className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">🏆</div>
                  )}
                  <div className="flex-1">
                    <p className={`font-medium text-sm ${earned ? "text-primary" : "text-muted-foreground"}`}>{a.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.min_goals_achieved || 0} {(a.min_goals_achieved || 0) === 1 ? "meta mensal" : "metas mensais"}
                    </p>
                  </div>
                  {earned && <CheckCircle2 className="w-5 h-5 text-primary" />}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <FinancialGoals showValues={showValues} />
    </div>
  );
};

export default IndependenceTab;
