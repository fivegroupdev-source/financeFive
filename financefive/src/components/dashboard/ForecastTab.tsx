import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Calculator } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface ForecastTabProps {
  showValues: boolean;
}


const ForecastTab = ({ showValues }: ForecastTabProps) => {
  const { user } = useAuth();

  const fmt = (v: number) =>
    showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "••••••";

  const { data: fixedIncome = [] } = useQuery({
    queryKey: ["fixed-income", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("fixed_income_investments").select("*");
      return data || [];
    },
    enabled: !!user,
  });

  // Fetch latest complete monthly_rates (non-null values)
  const { data: latestRates, isLoading: ratesLoading } = useQuery({
    queryKey: ["latest-monthly-rates-forecast"],
    queryFn: async () => {
      const [selicRes, cdiRes, ipcaRes] = await Promise.all([
        supabase.from("monthly_rates").select("selic").not("selic", "is", null)
          .order("year_month", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("monthly_rates").select("cdi").not("cdi", "is", null)
          .order("year_month", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("monthly_rates").select("ipca").not("ipca", "is", null)
          .order("year_month", { ascending: false }).limit(1).maybeSingle(),
      ]);
      return {
        selic: selicRes.data?.selic ?? null,
        cdi: cdiRes.data?.cdi ?? null,
        ipca: ipcaRes.data?.ipca ?? null,
      };
    },
  });

  // Fetch market-data for poupança (BCB series 196 = monthly rate)
  const { data: market } = useQuery({
    queryKey: ["market-data"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("market-data");
      if (error) throw error;
      return data as Record<string, number | null>;
    },
    staleTime: 15 * 60 * 1000,
  });

  const totalInvested = fixedIncome.reduce((s: number, i: any) => s + Number(i.amount || 0), 0);

  // Selic from monthly_rates is already annualized (series 432 = base 252)
  // CDI and IPCA are monthly rates that need annualization
  const selicAnnual = latestRates?.selic ? latestRates.selic / 100 : 0.1425;
  const cdiAnnual = latestRates?.cdi ? Math.pow(1 + latestRates.cdi / 100, 12) - 1 : 0.1365;
  const ipcaAnnual = latestRates?.ipca ? Math.pow(1 + latestRates.ipca / 100, 12) - 1 : 0.045;
  // Poupança from BCB (series 196 = monthly %). When Selic > 8.5%: 0.5% a.m. + TR
  const poupancaAnnual = market?.poupanca
    ? Math.pow(1 + market.poupanca / 100, 12) - 1
    : 0.0832;

  // Generate 20-year projection
  const projectionData = [];
  let valSelic = totalInvested;
  let valCdi = totalInvested;
  let valPoupanca = totalInvested;
  let valInflacao = totalInvested;

  for (let year = 0; year <= 20; year++) {
    projectionData.push({
      year: `Ano ${year}`,
      yearNum: year,
      selic: Math.round(valSelic * 100) / 100,
      cdi: Math.round(valCdi * 100) / 100,
      poupanca: Math.round(valPoupanca * 100) / 100,
      inflacao: Math.round(valInflacao * 100) / 100,
    });
    valSelic *= 1 + selicAnnual;
    valCdi *= 1 + cdiAnnual;
    valPoupanca *= 1 + poupancaAnnual;
    valInflacao *= 1 + ipcaAnnual;
  }

  const rateCards = [
    { label: "Selic (a.a.)", value: `${(selicAnnual * 100).toFixed(2)}%`, color: "text-primary" },
    { label: "CDI (a.a.)", value: `${(cdiAnnual * 100).toFixed(2)}%`, color: "text-green-600" },
    { label: "Poupança (a.a.)", value: `${(poupancaAnnual * 100).toFixed(2)}%`, color: "text-secondary" },
    { label: "IPCA (a.a.)", value: `${(ipcaAnnual * 100).toFixed(2)}%`, color: "text-red-600" },
  ];

  if (ratesLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-muted rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Total invested */}
      <div className="rounded-[24px] border border-[#D4AF37] bg-gradient-to-br from-[#123A5E] via-[#1D4E7A] to-[#2E5F95] p-6 text-white shadow-[0_16px_40px_rgba(18,58,94,0.22)]">
        <div className="flex items-center gap-3 mb-2">
          <Calculator className="w-5 h-5 text-[#FFD970]" />
          <span className="text-sm font-semibold uppercase tracking-[0.2em] text-[#DDEEFF]">Total investido em Renda Fixa</span>
        </div>
        <p className="text-3xl font-display font-black tracking-tight">{fmt(totalInvested)}</p>
        <p className="text-sm mt-2 text-[#DDEEFF]">Seu futuro financeiro começou a ganhar brilho.</p>
      </div>

      {/* Current rates */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {rateCards.map((r) => (
          <div key={r.label} className="rounded-[18px] border border-[#D4AF37] bg-gradient-to-br from-[#FFF9E6] via-[#FFF3C4] to-[#FFE28A] p-4 text-center shadow-[0_8px_20px_rgba(212,175,55,0.12)]">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7A5A14] mb-1">{r.label}</p>
            <p className={`text-lg font-display font-black ${r.color}`}>
              {showValues ? r.value : "••••"}
            </p>
          </div>
        ))}
      </div>

      {/* Chart */}
      {totalInvested > 0 && (
        <div className="rounded-[24px] border border-[#D4AF37] bg-gradient-to-br from-[#FFFDF7] via-[#FFF6D8] to-[#FFEAA8] p-6 shadow-[0_16px_40px_rgba(212,175,55,0.16)]">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-[#123A5E]" />
            <h3 className="text-sm font-black uppercase tracking-[0.18em] text-[#5B4200]">Projeção de rendimento — 20 anos</h3>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={projectionData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(210, 20%, 88%)" />
              <XAxis
                dataKey="yearNum"
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `${v}a`}
              />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) =>
                  showValues ? `${(v / 1000).toFixed(0)}k` : "••"
                }
              />
              <Tooltip
                formatter={(v: number, name: string) => [
                  fmt(v),
                  name === "selic" ? "Selic" : name === "cdi" ? "CDI" : name === "poupanca" ? "Poupança" : "IPCA (inflação)",
                ]}
                labelFormatter={(v) => `Ano ${v}`}
              />
              <Legend
                formatter={(value) =>
                  value === "selic" ? "Selic" : value === "cdi" ? "CDI" : value === "poupanca" ? "Poupança" : "IPCA (inflação)"
                }
              />
              <Line
                type="monotone"
                dataKey="selic"
                stroke="#123A5E"
                strokeWidth={3}
                dot={{ r: 3, fill: "#123A5E", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="cdi"
                stroke="#14B8A6"
                strokeWidth={3}
                dot={{ r: 3, fill: "#14B8A6", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="poupanca"
                stroke="#8B5CF6"
                strokeWidth={3}
                dot={{ r: 3, fill: "#8B5CF6", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="inflacao"
                stroke="#F59E0B"
                strokeWidth={3}
                dot={{ r: 3, fill: "#F59E0B", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Table */}
      <div className="rounded-[24px] border border-[#D4AF37] overflow-hidden bg-white/80 shadow-[0_10px_24px_rgba(212,175,55,0.12)]">
        <div className="p-4 border-b border-[#F1DD9E] bg-gradient-to-r from-[#FFF9E6] to-[#FFEAA8]">
          <h3 className="text-sm font-black uppercase tracking-[0.18em] text-[#5B4200]">Projeção ano a ano</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Ano</th>
                <th className="text-right px-4 py-3 font-medium text-primary">Selic</th>
                <th className="text-right px-4 py-3 font-medium text-green-600">CDI</th>
                <th className="text-right px-4 py-3 font-medium text-secondary">Poupança</th>
                <th className="text-right px-4 py-3 font-medium text-accent">IPCA</th>
              </tr>
            </thead>
            <tbody>
              {projectionData.map((row) => (
                <tr key={row.yearNum} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{row.year}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">{fmt(row.selic)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">{fmt(row.cdi)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">{fmt(row.poupanca)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">{fmt(row.inflacao)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {totalInvested === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <Calculator className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Adicione investimentos em Renda Fixa para ver a projeção.</p>
        </div>
      )}
    </div>
  );
};

export default ForecastTab;
