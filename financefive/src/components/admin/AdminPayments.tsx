import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Download } from "lucide-react";

const COLORS = ["hsl(235,85%,30%)", "hsl(262,47%,47%)", "hsl(45,100%,51%)", "hsl(4,82%,63%)", "hsl(187,71%,50%)"];

const AdminPayments = () => {
  const [period, setPeriod] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["admin-all-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
      return data || [];
    },
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["admin-plans-list"],
    queryFn: async () => {
      const { data } = await supabase.from("plans").select("*");
      return data || [];
    },
  });

  // Stats
  const totalUsers = profiles.length;
  const planCounts = profiles.reduce((acc: Record<string, number>, p: any) => {
    acc[p.plan] = (acc[p.plan] || 0) + 1;
    return acc;
  }, {});

  const pieData = Object.entries(planCounts).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }));

  // Monthly signups
  const monthlySignups: Record<string, number> = {};
  profiles.forEach((p: any) => {
    const m = p.created_at?.substring(0, 7);
    if (m) monthlySignups[m] = (monthlySignups[m] || 0) + 1;
  });
  const barData = Object.entries(monthlySignups)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, count]) => ({
      month: new Date(month + "-01").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }),
      cadastros: count,
    }));

  // Plan pricing
  const getPlanPrice = (planName: string) => {
    const plan = plans.find((p: any) => p.name?.toLowerCase() === planName.toLowerCase());
    return plan ? Number(plan.price) : 0;
  };

  const monthlyRevenue = profiles.reduce((total: number, p: any) => {
    return total + getPlanPrice(p.plan) / 12;
  }, 0);

  const exportCSV = () => {
    const header = "Nome,Plano,Status,Cadastro\n";
    const rows = profiles.map((p: any) =>
      `"${p.full_name}","${p.plan}","${p.is_blocked ? "Bloqueado" : "Ativo"}","${new Date(p.created_at).toLocaleDateString("pt-BR")}"`
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `usuarios_${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-display font-bold text-foreground">Relatórios & Pagamentos</h2>
        <div className="flex items-center gap-2">
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="input-field py-1.5 px-3 text-sm" />
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all">
            <Download className="w-4 h-4" /> Exportar CSV
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground">Total Usuários</p>
          <p className="text-2xl font-bold text-foreground">{totalUsers}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground">Plano Free</p>
          <p className="text-2xl font-bold text-foreground">{planCounts["free"] || 0}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground">Plano Individual</p>
          <p className="text-2xl font-bold text-foreground">{planCounts["individual"] || 0}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground">Plano Família</p>
          <p className="text-2xl font-bold text-foreground">{planCounts["familia"] || 0}</p>
        </div>
      </div>

      {/* Revenue estimate */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <p className="text-sm text-muted-foreground mb-1">Receita Mensal Estimada</p>
        <p className="text-3xl font-bold text-foreground">
          {monthlyRevenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
        </p>
        <p className="text-xs text-muted-foreground mt-1">Baseado nos planos ativos (valor anual / 12)</p>
      </div>

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">Distribuição por Plano</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-muted-foreground text-sm text-center py-8">Sem dados</p>
          )}
        </div>

        <div className="bg-card border border-border rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">Cadastros por Mês</h3>
          {barData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData}>
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="cadastros" fill="hsl(235,85%,30%)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-muted-foreground text-sm text-center py-8">Sem dados</p>
          )}
        </div>
      </div>

      {/* Users table */}
      <div className="bg-card border border-border rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Plano</th>
              <th className="px-4 py-3">Valor Anual</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Cadastro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {profiles.map((p: any) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium">{p.full_name}</td>
                <td className="px-4 py-3 capitalize">{p.plan}</td>
                <td className="px-4 py-3">{getPlanPrice(p.plan).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-medium ${p.is_blocked ? "text-destructive" : "text-emerald-600"}`}>
                    {p.is_blocked ? "Bloqueado" : "Ativo"}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{new Date(p.created_at).toLocaleDateString("pt-BR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminPayments;
