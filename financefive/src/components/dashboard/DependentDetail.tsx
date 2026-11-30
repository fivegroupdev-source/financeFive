import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Coins, TrendingUp, Star, Eye, EyeOff } from "lucide-react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line,
} from "recharts";

const CHART_COLORS = [
  "hsl(235, 85%, 30%)", "hsl(262, 47%, 47%)", "hsl(45, 100%, 51%)",
  "hsl(4, 82%, 63%)", "hsl(187, 71%, 50%)", "hsl(235, 85%, 50%)",
  "hsl(262, 47%, 60%)", "hsl(45, 100%, 40%)", "hsl(4, 82%, 50%)",
  "hsl(187, 71%, 40%)",
];

interface DependentDetailProps {
  dependent: {
    id: string;
    full_name: string;
    date_of_birth: string;
    points: number;
    responsible_user_id: string;
  };
  onBack: () => void;
}

const DependentDetail = ({ dependent, onBack }: DependentDetailProps) => {
  const [tab, setTab] = useState<"finance" | "investments" | "game">("finance");
  const [showValues, setShowValues] = useState(true);
  const age = Math.floor((Date.now() - new Date(dependent.date_of_birth).getTime()) / (365.25 * 24 * 60 * 60 * 1000));

  const { data, isLoading } = useQuery({
    queryKey: ["dependent-data", dependent.id],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("get-dependent-data", {
        body: { dependent_id: dependent.id },
      });
      if (error) throw error;
      return data as {
        transactions: any[];
        fixedIncome: any[];
        stocks: any[];
        options: any[];
        quizAnswers: any[];
        quizCategories: any[];
        totalPoints: number;
        categories: any[];
      };
    },
  });

  const tabs = [
    { id: "finance" as const, label: "Finanças", icon: Coins },
    { id: "investments" as const, label: "Investimentos", icon: TrendingUp },
    { id: "game" as const, label: "Game", icon: Star },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 rounded-lg hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <div>
            <h2 className="text-xl font-display font-bold text-foreground">{dependent.full_name}</h2>
            <p className="text-sm text-muted-foreground">{age} anos · {data?.totalPoints ?? dependent.points} pontos</p>
          </div>
        </div>
        <button onClick={() => setShowValues(!showValues)} className="p-2 rounded-lg hover:bg-muted transition-colors">
          {showValues ? <Eye className="w-5 h-5 text-foreground" /> : <EyeOff className="w-5 h-5 text-muted-foreground" />}
        </button>
      </div>

      <div className="flex gap-1 bg-muted rounded-xl p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="text-center py-10 text-muted-foreground">Carregando dados...</div>
      )}

      {!isLoading && data && (
        <>
          {tab === "finance" && <DepFinance transactions={data.transactions} categories={data.categories} showValues={showValues} />}
          {tab === "investments" && <DepInvestments fixedIncome={data.fixedIncome} stocks={data.stocks} options={data.options} showValues={showValues} />}
          {tab === "game" && <DepGame quizAnswers={data.quizAnswers} totalPoints={data.totalPoints} />}
        </>
      )}
    </div>
  );
};

/* ======================== FINANCE ======================== */
const DepFinance = ({ transactions, categories, showValues }: { transactions: any[]; categories: any[]; showValues: boolean }) => {
  const fmt = (v: number) => showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "••••••";

  const now = new Date();
  const monthTransactions = transactions.filter((t) => {
    const d = new Date(t.transaction_date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const totalIncome = monthTransactions.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const totalExpense = monthTransactions.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);

  // Expenses by category
  const expByCat: Record<string, number> = {};
  monthTransactions.filter((t) => t.type === "expense").forEach((t) => {
    const name = t.categories?.name || "Outros";
    expByCat[name] = (expByCat[name] || 0) + Number(t.amount);
  });
  const pieData = Object.entries(expByCat).map(([name, value]) => ({ name, value }));

  // Income vs Expense bar
  const barData = [
    { name: "Receita", value: totalIncome },
    { name: "Gasto", value: totalExpense },
  ];

  if (transactions.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-6 text-center">
        <Coins className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">O dependente ainda não registrou transações.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-xs text-muted-foreground">Receita</p>
          <p className="text-lg font-bold text-foreground">{fmt(totalIncome)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-xs text-muted-foreground">Gastos</p>
          <p className="text-lg font-bold text-destructive">{fmt(totalExpense)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-xs text-muted-foreground">Saldo</p>
          <p className={`text-lg font-bold ${totalIncome - totalExpense >= 0 ? "text-primary" : "text-destructive"}`}>
            {fmt(totalIncome - totalExpense)}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pieData.length > 0 && (
          <div className="bg-card border border-border rounded-2xl p-4">
            <h4 className="font-display font-bold text-foreground mb-3 text-sm">Gastos por Categoria</h4>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {pieData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="bg-card border border-border rounded-2xl p-4">
          <h4 className="font-display font-bold text-foreground mb-3 text-sm">Receita vs Gastos</h4>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Bar dataKey="value" fill="hsl(235, 85%, 30%)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Transaction list */}
      <div className="bg-card border border-border rounded-2xl p-4">
        <h4 className="font-display font-bold text-foreground mb-3 text-sm">Transações do Mês</h4>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {monthTransactions.map((t) => (
            <div key={t.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
              <div>
                <p className="text-sm font-medium text-foreground">{t.categories?.name || t.description || "—"}</p>
                <p className="text-xs text-muted-foreground">{new Date(t.transaction_date).toLocaleDateString("pt-BR")}</p>
              </div>
              <p className={`text-sm font-bold ${t.type === "income" ? "text-primary" : "text-destructive"}`}>
                {t.type === "income" ? "+" : "-"}{fmt(Number(t.amount))}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ======================== INVESTMENTS ======================== */
const DepInvestments = ({ fixedIncome, stocks, options, showValues }: { fixedIncome: any[]; stocks: any[]; options: any[]; showValues: boolean }) => {
  const [subTab, setSubTab] = useState<"fixed" | "stocks">("fixed");
  const fmt = (v: number) => showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "••••••";

  const totalFixed = fixedIncome.reduce((s, i) => s + Number(i.amount), 0);
  const totalStocks = stocks.reduce((s, i) => s + Number(i.buy_price) * Number(i.quantity), 0);

  const hasData = fixedIncome.length > 0 || stocks.length > 0;

  if (!hasData) {
    return (
      <div className="bg-card border border-border rounded-2xl p-6 text-center">
        <TrendingUp className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">O dependente ainda não registrou investimentos.</p>
      </div>
    );
  }

  // Chart data - monthly totals
  const chartData: { month: string; total: number }[] = [];
  const months: Record<string, number> = {};
  fixedIncome.forEach((i) => {
    const m = i.start_date?.slice(0, 7);
    if (m) months[m] = (months[m] || 0) + Number(i.amount);
  });
  stocks.forEach((i) => {
    const m = i.start_date?.slice(0, 7);
    if (m) months[m] = (months[m] || 0) + Number(i.buy_price) * Number(i.quantity);
  });
  Object.entries(months).sort().forEach(([month, total]) => {
    chartData.push({ month, total });
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-xs text-muted-foreground">Renda Fixa</p>
          <p className="text-lg font-bold text-foreground">{fmt(totalFixed)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-xs text-muted-foreground">Ações</p>
          <p className="text-lg font-bold text-foreground">{fmt(totalStocks)}</p>
        </div>
      </div>

      {chartData.length > 1 && (
        <div className="bg-card border border-border rounded-2xl p-4">
          <h4 className="font-display font-bold text-foreground mb-3 text-sm">Evolução dos Investimentos</h4>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Line type="monotone" dataKey="total" stroke="hsl(235, 85%, 30%)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Sub tabs */}
      <div className="flex gap-1 bg-muted rounded-lg p-1">
        <button onClick={() => setSubTab("fixed")} className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-colors ${subTab === "fixed" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
          Renda Fixa ({fixedIncome.length})
        </button>
        <button onClick={() => setSubTab("stocks")} className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-colors ${subTab === "stocks" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
          Ações ({stocks.length})
        </button>
      </div>

      {subTab === "fixed" && (
        <div className="space-y-2">
          {fixedIncome.map((inv) => (
            <div key={inv.id} className="bg-card border border-border rounded-xl p-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium text-foreground text-sm">{inv.asset_name}</p>
                  <p className="text-xs text-muted-foreground">{inv.broker} · {Number(inv.rate_annual).toFixed(2)}% a.a.</p>
                </div>
                <p className="font-bold text-foreground text-sm">{fmt(Number(inv.amount))}</p>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {new Date(inv.start_date).toLocaleDateString("pt-BR")} → {new Date(inv.end_date).toLocaleDateString("pt-BR")}
              </p>
            </div>
          ))}
        </div>
      )}

      {subTab === "stocks" && (
        <div className="space-y-2">
          {stocks.map((inv) => (
            <div key={inv.id} className="bg-card border border-border rounded-xl p-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium text-foreground text-sm">{inv.asset_name}</p>
                  <p className="text-xs text-muted-foreground">{inv.broker} · {Number(inv.quantity)} un. × {fmt(Number(inv.buy_price))}</p>
                </div>
                <p className="font-bold text-foreground text-sm">{fmt(Number(inv.buy_price) * Number(inv.quantity))}</p>
              </div>
              {inv.stock_exits?.length > 0 && (
                <p className="text-xs text-muted-foreground mt-1">{inv.stock_exits.length} saída(s) registrada(s)</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ======================== GAME ======================== */
const DepGame = ({ quizAnswers, totalPoints }: { quizAnswers: any[]; totalPoints: number }) => {
  if (quizAnswers.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-6 text-center">
        <Star className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">O dependente ainda não respondeu perguntas no quiz.</p>
      </div>
    );
  }

  const totalCorrect = quizAnswers.filter((a) => a.is_correct).length;
  const accuracy = quizAnswers.length > 0 ? ((totalCorrect / quizAnswers.length) * 100).toFixed(1) : "0";

  // Days completed
  const dayMap: Record<string, number> = {};
  quizAnswers.forEach((a: any) => {
    const day = a.answered_at?.slice(0, 10);
    if (day) dayMap[day] = (dayMap[day] || 0) + 1;
  });
  const daysCompleted = Object.values(dayMap).filter((c) => c >= 6).length;

  // Stats by category
  const catStats: Record<string, { total: number; correct: number }> = {};
  quizAnswers.forEach((a: any) => {
    const catName = a.quiz_questions?.quiz_categories?.name || "Sem categoria";
    if (!catStats[catName]) catStats[catName] = { total: 0, correct: 0 };
    catStats[catName].total++;
    if (a.is_correct) catStats[catName].correct++;
  });

  const catChartData = Object.entries(catStats).map(([name, s]) => ({
    name: name.length > 12 ? name.slice(0, 12) + "…" : name,
    pct: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
  }));

  const overallPieData = [
    { name: "Acertos", value: totalCorrect },
    { name: "Erros", value: quizAnswers.length - totalCorrect },
  ];

  return (
    <div className="space-y-4">
      {/* Stats cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <Star className="w-4 h-4 text-accent" />
          </div>
          <p className="text-xl font-bold text-foreground">{totalPoints}</p>
          <p className="text-xs text-muted-foreground">Pontos</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-xl font-bold text-foreground">{accuracy}%</p>
          <p className="text-xs text-muted-foreground">Acertos</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-xl font-bold text-foreground">{daysCompleted}</p>
          <p className="text-xs text-muted-foreground">Dias completos</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4">
          <h4 className="font-display font-bold text-foreground mb-3 text-sm">Acertos Totais</h4>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={overallPieData} cx="50%" cy="50%" outerRadius={60} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                <Cell fill="hsl(235, 85%, 30%)" />
                <Cell fill="hsl(4, 82%, 63%)" />
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        {catChartData.length > 0 && (
          <div className="bg-card border border-border rounded-2xl p-4">
            <h4 className="font-display font-bold text-foreground mb-3 text-sm">Acertos por Categoria</h4>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={catChartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => `${v}%`} />
                <Bar dataKey="pct" fill="hsl(262, 47%, 47%)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent answers */}
      <div className="bg-card border border-border rounded-2xl p-4">
        <h4 className="font-display font-bold text-foreground mb-3 text-sm">Últimas Respostas</h4>
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {quizAnswers.slice(0, 20).map((a: any) => (
            <div key={a.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
              <div>
                <p className="text-xs text-muted-foreground">{a.quiz_questions?.quiz_categories?.name || "—"}</p>
                <p className="text-xs text-muted-foreground">{new Date(a.answered_at).toLocaleDateString("pt-BR")}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold ${a.is_correct ? "text-primary" : "text-destructive"}`}>
                  {a.is_correct ? `+${a.points_earned} pts` : "Errou"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DependentDetail;
