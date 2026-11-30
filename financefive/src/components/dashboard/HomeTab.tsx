import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import mascotHappy from "@/assets/mascot-happy.png";
import mascotNeutral from "@/assets/mascot-neutral.png";
import mascotSad from "@/assets/mascot-sad.png";


interface HomeTabProps {
  showValues: boolean;
}

const MARKET_INDICATORS = [
  { label: "Selic", key: "selic", source: "db", suffix: "a.a." },
  { label: "CDI", key: "cdi", source: "api", suffix: "a.m." },
  { label: "IPCA", key: "ipca", source: "api", suffix: "a.m." },
  { label: "Poupança", key: "poupanca", source: "api", suffix: "a.m." },
  { label: "Dólar", key: "dolar", source: "api", suffix: "" },
  { label: "Ouro", key: "ouro", source: "api", suffix: "" },
  { label: "Bitcoin", key: "bitcoin", source: "api", suffix: "" },
  { label: "Ibovespa", key: "ibovespa", source: "api", suffix: "" },
];

const fetchMarketData = async () => {
  try {
    const { data, error } = await supabase.functions.invoke("market-data");
    if (error) throw error;
    return data as Record<string, number | null>;
  } catch {
    return { selic: null, cdi: null, ipca: null, poupanca: null, dolar: null, ouro: null, bitcoin: null, ibovespa: null };
  }
};

const HomeTab = ({ showValues }: HomeTabProps) => {
  const { user } = useAuth();
  const [monthInputs, setMonthInputs] = useState({ investment: "", income: "", balance: "" });

  const { data: userRole } = useQuery({
    queryKey: ["user-role", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user!.id).maybeSingle();
      return data?.role ?? "responsible";
    },
    enabled: !!user,
  });

  const isMinor = userRole === "minor";

  const { data: summary } = useQuery({
    queryKey: ["transaction-summary", user?.id],
    queryFn: async () => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
      const startOfYear = new Date(now.getFullYear(), 0, 1).toISOString().split("T")[0];

      const { data: monthData } = await supabase
        .from("transactions")
        .select("type, amount")
        .gte("transaction_date", startOfMonth)
        .lte("transaction_date", endOfMonth);

      const { data: yearData } = await supabase
        .from("transactions")
        .select("type, amount")
        .gte("transaction_date", startOfYear)
        .lte("transaction_date", endOfMonth);

      const mIncome = (monthData || []).filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
      const mExpense = (monthData || []).filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);

      const yIncome = (yearData || []).filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
      const yExpense = (yearData || []).filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);

      return {
        income: mIncome, expense: mExpense, balance: mIncome - mExpense,
        yearIncome: yIncome, yearExpense: yExpense, yearBalance: yIncome - yExpense,
      };
    },
    enabled: !!user,
  });

  const { data: recentExpenses } = useQuery({
    queryKey: ["recent-expenses-home", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("transactions")
        .select("type, amount")
        .order("transaction_date", { ascending: false })
        .limit(50);

      return (data || []).filter((t: any) => t.type === "expense");
    },
    enabled: !!user,
  });

  const { data: market, isLoading: marketLoading } = useQuery({
    queryKey: ["market-data"],
    queryFn: fetchMarketData,
    staleTime: 15 * 60 * 1000,
    refetchInterval: 15 * 60 * 1000,
  });

  // Fetch latest complete monthly_rates (with non-null CDI/IPCA)
  const { data: latestRates } = useQuery({
    queryKey: ["latest-monthly-rates-home"],
    queryFn: async () => {
      // Get latest with non-null CDI (complete month)
      const { data: cdiRow } = await supabase
        .from("monthly_rates")
        .select("*")
        .not("cdi", "is", null)
        .order("year_month", { ascending: false })
        .limit(1)
        .maybeSingle();

      // Get latest Selic (already annual from series 432)
      const { data: selicRow } = await supabase
        .from("monthly_rates")
        .select("selic")
        .not("selic", "is", null)
        .order("year_month", { ascending: false })
        .limit(1)
        .maybeSingle();

      // Get latest IPCA
      const { data: ipcaRow } = await supabase
        .from("monthly_rates")
        .select("ipca")
        .not("ipca", "is", null)
        .order("year_month", { ascending: false })
        .limit(1)
        .maybeSingle();

      return {
        selic: selicRow?.selic ?? null,
        cdi: cdiRow?.cdi ?? null,
        ipca: ipcaRow?.ipca ?? null,
      };
    },
  });

  useEffect(() => {
    const savedInvestment = localStorage.getItem("home-month-investment");
    const savedIncome = localStorage.getItem("home-month-income");
    const savedBalance = localStorage.getItem("home-month-balance");

    setMonthInputs({
      investment: savedInvestment ?? "",
      income: savedIncome ?? "",
      balance: savedBalance ?? "",
    });
  }, []);

  const fmt = (v: number) =>
    showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "••••••";

  const parseMonthInput = (value: string, fallback: number) => {
    if (!value.trim()) return fallback;
    const normalized = value.replace(/\./g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const monthInvestmentValue = parseMonthInput(monthInputs.investment, 0);
  const monthIncomeValue = parseMonthInput(monthInputs.income, summary?.income ?? 0);
  const monthExpenseValue = (recentExpenses || []).reduce((sum: number, t: any) => sum + Number(t.amount), 0);
  const monthBalanceValue = monthIncomeValue - monthExpenseValue;

  const fmtMarket = (v: number | null | undefined, prefix = "") => {
    if (v == null) return "—";
    if (!showValues) return "••••";
    if (v >= 1000) return prefix + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return prefix + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  };

  const monthCards = [
    { label: "Investimento do mês", value: monthInvestmentValue, cls: "text-accent", editable: true as const, inputKey: "investment" as const },
    { label: "Receitas do mês", value: monthIncomeValue, cls: "text-secondary", editable: true as const, inputKey: "income" as const },
    { label: "Gastos do mês", value: monthExpenseValue, cls: "text-destructive" },
    { label: "Saldo do mês", value: monthBalanceValue, cls: "text-primary" },
  ];

  const yearCards = [
    { label: "Investimento no ano", value: 0, cls: "text-accent" },
    { label: "Receitas no ano", value: summary?.yearIncome ?? 0, cls: "text-secondary" },
    { label: "Gastos no ano", value: summary?.yearExpense ?? 0, cls: "text-destructive" },
    { label: "Saldo no ano", value: summary?.yearBalance ?? 0, cls: "text-primary" },
  ];

  const getMarketValue = (key: string, source: string) => {
    if (source === "db" || key === "selic") {
      return latestRates?.selic ?? null;
    }
    if (key === "cdi") {
      return latestRates?.cdi ?? null;
    }
    if (key === "ipca") {
      return latestRates?.ipca ?? null;
    }
    if (!market) return null;
    return (market as any)[key] ?? null;
  };

  const getMarketDisplay = (ind: typeof MARKET_INDICATORS[0]) => {
    const v = getMarketValue(ind.key, ind.source);
    const suffix = ind.suffix ? ` ${ind.suffix}` : "";
    if (["selic", "cdi", "ipca", "poupanca"].includes(ind.key)) {
      return fmtMarket(v, "") + (v != null ? `%${suffix}` : "");
    }
    if (ind.key === "dolar") return fmtMarket(v, "R$ ");
    if (ind.key === "ouro" || ind.key === "bitcoin") return fmtMarket(v, "US$ ");
    if (ind.key === "ibovespa") return fmtMarket(v, "");
    return fmtMarket(v);
  };

  return (
    <div className="space-y-8">
      <div className="rounded-[28px] border border-[#123A5E] bg-gradient-to-br from-[#F6FBFF] via-[#EEF7FF] to-[#E2F0FF] p-6 shadow-[0_16px_40px_rgba(18,58,94,0.14)]">
        <div className="flex flex-col gap-2">
          <span className="inline-flex w-fit items-center rounded-full border border-[#123A5E] bg-[#EAF5FF] px-3 py-1 text-[11px] font-black uppercase tracking-[0.24em] text-[#123A5E] shadow-sm">
            🎮 Seu painel financeiro
          </span>
          <h1 className="text-2xl font-black uppercase tracking-[0.08em] text-[#123A5E] drop-shadow-sm">
            Bem-vindo à sua missão! 🚀
          </h1>
          <p className="text-[15px] font-semibold text-[#4E638A]">
            Cada valor conquistado vira uma nova etapa da sua jornada.
          </p>
        </div>
      </div>

      {/* Expressive mascot for minors */}
      {isMinor && (
        <div className="flex flex-col items-center gap-3 py-4">
          <img
            src={
              (summary?.balance ?? 0) > 0
                ? mascotHappy
                : (summary?.balance ?? 0) < 0
                ? mascotSad
                : mascotNeutral
            }
            alt="Mascote"
            className="w-32 h-32 animate-fade-in"
            width={512}
            height={512}
          />
          <p className="text-sm font-medium text-muted-foreground">
            {(summary?.balance ?? 0) > 0
              ? "Parabéns! Seu saldo está positivo! 🎉"
              : (summary?.balance ?? 0) < 0
              ? "Atenção! Seus gastos superaram as receitas 😟"
              : "Seu saldo está zerado. Vamos melhorar? 🤔"}
          </p>
        </div>
      )}

      {/* Resumo do Mês */}
      <div data-tour="home-summary-month">
        <h2 className="text-lg font-display font-semibold text-foreground mb-3">📅 Resumo do mês</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {monthCards.map((card) => (
            <div key={card.label} className="rounded-[20px] border border-[#123A5E] bg-gradient-to-br from-[#F9FCFF] to-[#EAF4FF] p-5 shadow-[0_8px_20px_rgba(18,58,94,0.12)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_12px_26px_rgba(18,58,94,0.18)]">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#5C718C]">{card.label}</p>
              {"editable" in card ? (
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={monthInputs[card.inputKey]}
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    setMonthInputs((prev) => ({ ...prev, [card.inputKey]: nextValue }));
                    localStorage.setItem(`home-month-${card.inputKey}`, nextValue);
                  }}
                  placeholder="Digite o valor"
                  className={`w-full bg-transparent text-xl font-black tabular-nums outline-none placeholder:text-[#8DA0C1] ${card.cls}`}
                />
              ) : (
                <p className={`text-xl font-black tabular-nums ${card.cls}`}>
                  {fmt(card.value)}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Acumulado no Ano */}
      <div data-tour="home-summary-year">
        <h2 className="text-lg font-display font-semibold text-foreground mb-3">📊 Acumulado no ano</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {yearCards.map((card) => (
            <div key={card.label} className="rounded-[20px] border border-[#123A5E] bg-gradient-to-br from-[#F9FCFF] to-[#EAF4FF] p-5 shadow-[0_8px_20px_rgba(18,58,94,0.12)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_12px_26px_rgba(18,58,94,0.18)]">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#5C718C]">{card.label}</p>
              <p className={`text-xl font-black tabular-nums ${card.cls}`}>
                {fmt(card.value)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Market Quotes */}
      <div data-tour="home-market">
        <h2 className="text-lg font-display font-semibold text-foreground mb-4">Cotações do mercado</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {MARKET_INDICATORS.map((ind) => {
            return (
              <div
                key={ind.key}
                className="rounded-[18px] border border-[#123A5E] bg-gradient-to-br from-[#F9FCFF] to-[#EAF4FF] p-4 flex flex-col gap-1 shadow-[0_6px_16px_rgba(18,58,94,0.1)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_10px_22px_rgba(18,58,94,0.14)]"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5C718C]">
                  {ind.label}{ind.suffix ? ` (${ind.suffix})` : ""}
                </span>
                <span className={`text-sm font-black tabular-nums ${ind.key === "ipca" ? "text-red-600" : "text-[#123A5E]"}`}>
                  {marketLoading ? (
                    <span className="inline-block w-16 h-4 bg-muted rounded animate-pulse" />
                  ) : (
                    getMarketDisplay(ind)
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default HomeTab;
