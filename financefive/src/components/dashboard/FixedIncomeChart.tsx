import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface FixedIncomeChartProps {
  showValues: boolean;
  investments: any[];
}

const COLORS = [
  "hsl(235, 85%, 30%)",
  "hsl(145, 60%, 40%)",
  "hsl(262, 47%, 47%)",
  "hsl(45, 100%, 51%)",
  "hsl(0, 72%, 51%)",
  "hsl(200, 80%, 40%)",
];

const FixedIncomeChart = ({ showValues, investments }: FixedIncomeChartProps) => {
  const fmt = (v: number) =>
    showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "••••••";

  const { data: monthlyRates = [] } = useQuery({
    queryKey: ["monthly-rates-chart"],
    queryFn: async () => {
      const { data } = await supabase
        .from("monthly_rates")
        .select("*")
        .order("year_month", { ascending: true });
      return data || [];
    },
  });

  if (!investments.length) return null;

  // Build a map of year_month -> rates
  const ratesMap: Record<string, { selic: number; cdi: number; ipca: number }> = {};
  monthlyRates.forEach((r: any) => {
    ratesMap[r.year_month] = {
      selic: Number(r.selic || 0) / 100,
      cdi: Number(r.cdi || 0) / 100,
      ipca: Number(r.ipca || 0) / 100,
    };
  });

  // Generate months from earliest start_date to latest end_date (or today)
  const today = new Date();
  let minDate = new Date(investments[0].start_date);
  let maxDate = today;

  investments.forEach((inv: any) => {
    const sd = new Date(inv.start_date);
    const ed = new Date(inv.end_date);
    if (sd < minDate) minDate = sd;
    if (ed > maxDate) maxDate = ed;
  });

  // Cap at 10 years forward max
  const maxCap = new Date(minDate);
  maxCap.setFullYear(maxCap.getFullYear() + 10);
  if (maxDate > maxCap) maxDate = maxCap;

  const months: string[] = [];
  const cursor = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  while (cursor <= maxDate) {
    const ym = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    months.push(ym);
    cursor.setMonth(cursor.getMonth() + 1);
  }

  if (months.length < 2) return null;

  // For each investment, compute accumulated value month by month
  const activeInvestments = investments.slice(0, 6); // max 6 lines

  const chartData = months.map((ym) => {
    const entry: any = { month: ym };
    activeInvestments.forEach((inv: any, idx: number) => {
      const key = `inv_${idx}`;
      const startYm = inv.start_date.slice(0, 7);
      const endYm = inv.end_date.slice(0, 7);

      if (ym < startYm) {
        entry[key] = null;
        return;
      }

      // Calculate accumulated value from start to this month
      let value = Number(inv.amount);
      const linkedTo = inv.linked_to?.toLowerCase(); // "selic", "cdi", "ipca" or null
      const annualRate = Number(inv.rate_annual || 0) / 100;
      const monthlyOwnRate = Math.pow(1 + annualRate, 1 / 12) - 1;

      // Walk month by month from start
      const walkStart = new Date(inv.start_date);
      const walkCursor = new Date(walkStart.getFullYear(), walkStart.getMonth() + 1, 1);

      while (true) {
        const walkYm = `${walkCursor.getFullYear()}-${String(walkCursor.getMonth() + 1).padStart(2, "0")}`;
        if (walkYm > ym) break;
        if (walkYm > endYm) break;

        let monthRate = monthlyOwnRate;
        if (linkedTo && ratesMap[walkYm]) {
          const indexRate = ratesMap[walkYm][linkedTo as keyof typeof ratesMap[string]] || 0;
          // linked_to means rate is "rate_annual% of index", e.g. 110% of CDI
          // So monthly return = indexRate * (annualRate as percentage, e.g. 1.10)
          // Actually the convention is: rate_annual is the spread or percentage of the index
          // Common Brazilian convention: "110% do CDI" means annualRate=110
          // Let's check: if rate_annual is like 12 (meaning 12% a.a.), it's absolute
          // If linked to an index, it typically means rate_annual% OF the index
          // E.g., rate_annual=110 means 110% of CDI
          if (annualRate > 0) {
            monthRate = indexRate * (annualRate > 1 ? annualRate : annualRate * 100);
            // If rate_annual is stored as e.g. 110 (percentage of index)
            // then annualRate = 1.10, so monthRate = indexRate * 1.10
            // If stored as 12 (12% a.a. absolute), annualRate = 0.12
            // We need to distinguish: if linked, treat rate as % of index
            monthRate = indexRate * (Number(inv.rate_annual) / 100);
          } else {
            monthRate = indexRate;
          }
        }

        value *= 1 + monthRate;
        walkCursor.setMonth(walkCursor.getMonth() + 1);
      }

      entry[key] = Math.round(value * 100) / 100;
    });
    return entry;
  });

  const formatMonth = (ym: string) => {
    const [y, m] = ym.split("-");
    const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    return `${monthNames[parseInt(m) - 1]}/${y.slice(2)}`;
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Acompanhamento — Renda Fixa</h3>
      </div>
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 10 }}
            tickFormatter={formatMonth}
            interval={Math.max(0, Math.floor(months.length / 8))}
          />
          <YAxis
            tick={{ fontSize: 11 }}
            tickFormatter={(v) => (showValues ? `${(v / 1000).toFixed(0)}k` : "••")}
          />
          <Tooltip
            formatter={(v: number, name: string) => {
              const idx = parseInt(name.replace("inv_", ""));
              const inv = activeInvestments[idx];
              return [fmt(v), inv?.asset_name || name];
            }}
            labelFormatter={formatMonth}
          />
          <Legend
            formatter={(value: string) => {
              const idx = parseInt(value.replace("inv_", ""));
              const inv = activeInvestments[idx];
              if (!inv) return value;
              const suffix = inv.linked_to ? ` (${Number(inv.rate_annual)}% ${inv.linked_to})` : ` (${Number(inv.rate_annual)}% a.a.)`;
              return `${inv.asset_name}${suffix}`;
            }}
          />
          {activeInvestments.map((_: any, idx: number) => (
            <Line
              key={idx}
              type="monotone"
              dataKey={`inv_${idx}`}
              stroke={COLORS[idx % COLORS.length]}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default FixedIncomeChart;
