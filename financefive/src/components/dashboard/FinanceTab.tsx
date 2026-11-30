import { useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Pencil, Tag, CalendarDays, CircleDollarSign, Wallet, Landmark } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

const PAYMENT_MODES = [
  { value: "pix", label: "PIX" },
  { value: "credit", label: "Crédito" },
  { value: "debit", label: "Débito" },
  { value: "cash", label: "Dinheiro" },
  { value: "transfer", label: "Transferência" },
  { value: "boleto", label: "Boleto" },
];

const REQUIRED_EXPENSE_CATEGORIES = [
  { name: "Farmacia", icon: "💊" },
  { name: "Mercado", icon: "🛒" },
  { name: "Aluguel", icon: "🏠" },
  { name: "Agua", icon: "💧" },
  { name: "Luz", icon: "💡" },
  { name: "Gas", icon: "🔥" },
  { name: "Roupas", icon: "👕" },
  { name: "Gasolina", icon: "🚗" },
  { name: "Manutencao de Carro", icon: "🛠️" },
  { name: "Lazer", icon: "🎉" },
];

const normalizeCategoryName = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

const isMercadoCategory = (name?: string | null) =>
  normalizeCategoryName(name || "") === "mercado";

const renderCategoryPieLabel = ({ cx, cy, midAngle, outerRadius, name }: any) => {
  const centerX = Number(cx || 0);
  const centerY = Number(cy || 0);
  const radius = Number(outerRadius || 0) + 14;
  const angle = (-Number(midAngle || 0) * Math.PI) / 180;
  const x = centerX + radius * Math.cos(angle);
  const y = centerY + radius * Math.sin(angle);

  return (
    <text
      x={x}
      y={y}
      fill="#F5F8FF"
      textAnchor={x > centerX ? "start" : "end"}
      dominantBaseline="central"
      fontSize={11}
      fontWeight={600}
    >
      {String(name)}
    </text>
  );
};

const REQUIRED_EXPENSE_BY_NAME = new Map(
  REQUIRED_EXPENSE_CATEGORIES.map((category) => [normalizeCategoryName(category.name), category])
);

const CHART_COLORS = [
  "#0F2A5F", "#16408A", "#1F56B8", "#C9A23A", "#E7C86D", "#9B7B2F",
  "#2B66C0", "#6E8FCA", "#2F4A78", "#B58C31", "#D7B45B", "#7B6327",
];

interface FinanceTabProps {
  showValues: boolean;
}

const FinanceTab = ({ showValues }: FinanceTabProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const financeTopRef = useRef<HTMLDivElement | null>(null);
  const [form, setForm] = useState({
    type: "expense" as "income" | "expense",
    amount: "",
    description: "",
    category_id: "",
    payment_mode: "pix",
    transaction_date: new Date().toISOString().split("T")[0],
    installments: "1",
  });

  const resetForm = () => {
    setForm({ type: "expense", amount: "", description: "", category_id: "", payment_mode: "pix", transaction_date: new Date().toISOString().split("T")[0], installments: "1" });
    setEditingId(null);
  };

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data } = await supabase.from("categories").select("*");
      const current = data || [];
      const existingNames = new Set(current.map((c: any) => normalizeCategoryName(c.name)));
      const missing = REQUIRED_EXPENSE_CATEGORIES.filter((c) => !existingNames.has(normalizeCategoryName(c.name)));

      if (missing.length === 0) return current;

      const { data: inserted } = await supabase
        .from("categories")
        .insert(missing.map((c) => ({ name: c.name, type: "expense", icon: c.icon })))
        .select("*");

      return [...current, ...(inserted || [])];
    },
  });

  const { data: transactions, isLoading } = useQuery({
    queryKey: ["transactions", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("transactions")
        .select("*, categories(name, icon)")
        .order("transaction_date", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!user,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const totalInstallments = parseInt(form.installments) || 1;
      const amount = parseFloat(form.amount);
      const resolveCategoryId = async () => {
        if (!form.category_id) return null;
        if (!form.category_id.startsWith("preset:")) return form.category_id;

        const categoryName = form.category_id.replace("preset:", "");
        const normalizedName = normalizeCategoryName(categoryName);

        const { data: existing } = await supabase
          .from("categories")
          .select("id, name")
          .eq("type", form.type);

        const matched = (existing || []).find((c: any) => normalizeCategoryName(c.name) === normalizedName);
        if (matched?.id) return matched.id;

        const categoryMeta = REQUIRED_EXPENSE_BY_NAME.get(normalizedName);
        const { data: created, error } = await supabase
          .from("categories")
          .insert({ name: categoryName, type: form.type, icon: categoryMeta?.icon || null })
          .select("id")
          .single();

        if (error) throw error;
        return created?.id || null;
      };

      const resolvedCategoryId = await resolveCategoryId();

      if (editingId) {
        const payload = {
          type: form.type,
          amount,
          description: form.description || null,
          category_id: resolvedCategoryId,
          payment_mode: form.payment_mode,
          transaction_date: form.transaction_date,
        };
        const { error } = await supabase.from("transactions").update(payload).eq("id", editingId);
        if (error) throw error;
      } else if (totalInstallments > 1 && form.type === "expense") {
        const baseDate = new Date(form.transaction_date + "T12:00:00");
        const rows = Array.from({ length: totalInstallments }, (_, i) => {
          const d = new Date(baseDate);
          d.setMonth(d.getMonth() + i);
          return {
            type: form.type,
            amount,
            description: `${form.description || "Parcela"} (${i + 1}/${totalInstallments})`,
            category_id: resolvedCategoryId,
            payment_mode: form.payment_mode,
            transaction_date: d.toISOString().split("T")[0],
            user_id: user!.id,
          };
        });
        const { error } = await supabase.from("transactions").insert(rows);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("transactions").insert({
          type: form.type,
          amount,
          description: form.description || null,
          category_id: resolvedCategoryId,
          payment_mode: form.payment_mode,
          transaction_date: form.transaction_date,
          user_id: user!.id,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["transaction-summary"] });
      setShowForm(false);
      resetForm();
      toast({ title: editingId ? "Transação atualizada!" : "Transação adicionada!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("transactions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["transaction-summary"] });
      toast({ title: "Transação removida." });
    },
  });

  const startEdit = (t: any) => {
    setForm({
      type: t.type,
      amount: String(t.amount),
      description: t.description || "",
      category_id: t.category_id || "",
      payment_mode: t.payment_mode || "pix",
      transaction_date: t.transaction_date,
      installments: "1",
    });
    setEditingId(t.id);
    setShowForm(true);

    // Move user to the form panel at the top so editing is immediate.
    requestAnimationFrame(() => {
      financeTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const filteredCategories = categories?.filter((c: any) => c.type === form.type) || [];
  const displayedCategories = REQUIRED_EXPENSE_CATEGORIES.map((required) => {
    const existing = filteredCategories.find((c: any) => normalizeCategoryName(c.name) === normalizeCategoryName(required.name));
    return existing || { id: `preset:${required.name}`, name: required.name };
  });

  const getCategoryIcon = (category: any) => {
    const required = REQUIRED_EXPENSE_BY_NAME.get(normalizeCategoryName(category.name));
    return category.icon || required?.icon || "🏷️";
  };

  const expenseByCategory = (transactions || [])
    .filter((t: any) => t.type === "expense")
    .reduce((acc: Record<string, number>, t: any) => {
      const name = t.categories?.name || "Sem categoria";
      acc[name] = (acc[name] || 0) + Number(t.amount);
      return acc;
    }, {});
  const pieData = Object.entries(expenseByCategory).map(([name, value]) => ({ name, value }));
  const totalExpensesCurrentMonth = pieData.reduce((sum, item) => sum + Number(item.value), 0);
  const categoryInsights = [...pieData]
    .sort((a, b) => Number(b.value) - Number(a.value))
    .slice(0, 4)
    .map((item) => ({
      ...item,
      percentage: totalExpensesCurrentMonth > 0 ? (Number(item.value) / totalExpensesCurrentMonth) * 100 : 0,
    }));

  const monthlyData = (transactions || []).reduce((acc: Record<string, { income: number; expense: number }>, t: any) => {
    const month = t.transaction_date?.slice(0, 7);
    if (!acc[month]) acc[month] = { income: 0, expense: 0 };
    acc[month][t.type as "income" | "expense"] += Number(t.amount);
    return acc;
  }, {});
  const barData = Object.entries(monthlyData)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, v]) => ({
      month: new Date(month + "-15").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }),
      Receitas: v.income,
      Gastos: v.expense,
    }));

  const fmt = (v: number) =>
    showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "••••••";

  return (
    <div className="relative space-y-8 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 select-none">
        <div className="absolute left-1/2 top-20 -translate-x-1/2 text-[34px] font-black tracking-[0.16em] text-[#7FB0FF]/18 sm:top-16 sm:text-[56px] sm:tracking-[0.2em] sm:text-[#7FB0FF]/22 lg:text-[72px]">
          FinanceFive
        </div>
        <div className="absolute left-1/2 top-36 -translate-x-1/2 text-[#7FB0FF]/16 sm:text-[#7FB0FF]/20 sm:top-36 lg:top-40">
          <CircleDollarSign className="h-10 w-10 sm:h-14 sm:w-14 lg:h-16 lg:w-16" />
        </div>
      </div>

      <div
        ref={financeTopRef}
        className="rounded-2xl border border-[#D5B662]/45 bg-gradient-to-r from-[#0B1F44] via-[#123A79] to-[#1F56B8] p-5 text-white shadow-[0_12px_38px_rgba(6,20,53,0.45)]"
        data-tour="finance-form"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-display font-bold text-[#FFE8A8]">Painel Financeiro</h2>
            <p className="mt-1 text-sm text-[#DCE9FF]">Acompanhe entradas, saídas e categorias com visão clara do seu dinheiro.</p>
          </div>
          <button
            onClick={() => { resetForm(); setShowForm(!showForm); }}
            className="flex items-center gap-2 rounded-lg border border-[#E7C86D]/80 bg-[#E7C86D] px-4 py-2 text-sm font-semibold text-[#10264F] transition-all hover:bg-[#F4DA8F] active:scale-95"
          >
            <Plus className="h-4 w-4" /> Nova transação
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }}
          className="rounded-2xl border border-[#D5B662]/40 bg-gradient-to-b from-[#F6F9FF] to-[#EEF4FF] p-6 space-y-4 shadow-[0_10px_28px_rgba(20,45,96,0.14)]"
        >
          <h3 className="text-sm font-semibold text-[#163975]">{editingId ? "Editar transação" : "Nova transação"}</h3>
          <p className="text-xs text-[#5C6F95]">Preencha os campos para registrar sua movimentação com precisão.</p>

          <div className="grid gap-2 sm:grid-cols-4">
            <div className="flex items-center gap-2 rounded-lg border border-[#E4D29A] bg-[#FFF9EA] px-3 py-2 text-xs text-[#7A5A1A]">
              <CircleDollarSign className="h-4 w-4 text-[#C9A23A]" />
              Tipo e valor
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-[#E4D29A] bg-[#FFF9EA] px-3 py-2 text-xs text-[#7A5A1A]">
              <Tag className="h-4 w-4 text-[#C9A23A]" />
              Categoria
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-[#E4D29A] bg-[#FFF9EA] px-3 py-2 text-xs text-[#7A5A1A]">
              <Wallet className="h-4 w-4 text-[#C9A23A]" />
              Pagamento
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-[#E4D29A] bg-[#FFF9EA] px-3 py-2 text-xs text-[#7A5A1A]">
              <CalendarDays className="h-4 w-4 text-[#C9A23A]" />
              Data
            </div>
          </div>

          <div className="flex gap-2">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm((p) => ({ ...p, type: t, category_id: "" }))}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                  form.type === t
                    ? t === "expense" ? "bg-[#B3272E] text-white" : "bg-[#1F56B8] text-white"
                    : "bg-[#DDE6F8] text-[#48618E]"
                }`}
              >
                {t === "expense" ? "Gasto" : "Receita"}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <input type="number" step="0.01" placeholder="Valor (R$)" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} className="w-full rounded-lg border border-[#C9D6F0] bg-white px-4 py-3 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30" required />
            <input type="date" value={form.transaction_date} onChange={(e) => setForm((p) => ({ ...p, transaction_date: e.target.value }))} className="w-full rounded-lg border border-[#C9D6F0] bg-white px-4 py-3 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30" required />
            <select value={form.category_id} onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))} className="w-full rounded-lg border border-[#C9D6F0] bg-white px-4 py-3 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30">
              <option value="">Selecione a categoria</option>
              {displayedCategories.map((c: any) => (<option key={c.id} value={c.id}>{getCategoryIcon(c)} {c.name}</option>))}
            </select>
            <select value={form.payment_mode} onChange={(e) => setForm((p) => ({ ...p, payment_mode: e.target.value }))} className="w-full rounded-lg border border-[#C9D6F0] bg-white px-4 py-3 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30">
              {PAYMENT_MODES.map((pm) => (<option key={pm.value} value={pm.value}>{pm.label}</option>))}
            </select>
          </div>

          <input type="text" placeholder="Descrição (opcional)" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="w-full rounded-lg border border-[#C9D6F0] bg-white px-4 py-3 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30" />

          {form.type === "expense" && !editingId && (
            <select value={form.installments} onChange={(e) => setForm((p) => ({ ...p, installments: e.target.value }))} className="w-full rounded-lg border border-[#C9D6F0] bg-white px-4 py-3 text-sm text-[#163975] focus:outline-none focus:ring-2 focus:ring-[#1F56B8]/30">
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={String(i + 1)}>{i + 1}x {i === 0 ? "(à vista)" : ""}</option>
              ))}
            </select>
          )}


          <div className="flex gap-3">
            {editingId && (
              <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="flex-1 rounded-lg border border-[#BAC9E8] py-3 text-sm font-medium text-[#27406F] transition-colors hover:bg-[#E7EEFB]">Cancelar</button>
            )}
            <button type="submit" disabled={saveMutation.isPending || !form.amount} className={`${editingId ? "flex-1" : "w-full"} rounded-lg bg-[#1F56B8] py-3 text-sm font-semibold text-white transition-all hover:bg-[#19489D] active:scale-[0.97] disabled:opacity-50`}>
              {saveMutation.isPending ? "Salvando..." : editingId ? "Atualizar" : "Salvar"}
            </button>
          </div>
        </form>
      )}

      {/* Charts */}
      {(pieData.length > 0 || barData.length > 0) && (
        <div className="grid lg:grid-cols-2 gap-6">
          {pieData.length > 0 && (
            <div className="rounded-2xl border border-[#D5B662]/45 bg-gradient-to-br from-[#0F2A5F] via-[#1C4A98] to-[#C9A23A] p-6 text-white shadow-[0_14px_35px_rgba(11,33,77,0.35)]">
              <h3 className="mb-1 text-sm font-semibold text-[#FFE8A8]">Gastos por categoria</h3>
              <p className="mb-4 text-xs text-[#EFF5FF]">Veja onde os gastos recentes estão concentrados por categoria.</p>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={renderCategoryPieLabel}>
                    {pieData.map((_, i) => (<Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />))}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmt(v)} />
                </PieChart>
              </ResponsiveContainer>

              {categoryInsights.length > 0 && (
                <div className="mt-2 space-y-2">
                  {categoryInsights.map((item, index) => (
                    <div key={item.name} className="flex items-center justify-between rounded-lg bg-white/15 px-3 py-2 text-xs backdrop-blur-sm">
                      <span className={isMercadoCategory(item.name) ? "text-black" : "text-[#F5F8FF]"}>{index + 1}. {item.name}</span>
                      <span className="font-semibold text-[#FFE8A8]">{item.percentage.toFixed(0)}% · {fmt(Number(item.value))}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {barData.length > 0 && (
            <div className="rounded-2xl border border-[#D5B662]/35 bg-gradient-to-b from-[#F7FAFF] to-[#EDF3FF] p-6 shadow-[0_10px_28px_rgba(20,45,96,0.14)]">
              <h3 className="mb-1 text-sm font-semibold text-[#163975]">Fluxo mensal</h3>
              <p className="mb-4 text-xs text-[#5C6F95]">Compare rapidamente entradas e saídas dos últimos meses.</p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D3E0F7" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#2C4A7F" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#2C4A7F" }} />
                  <Tooltip formatter={(v: number) => fmt(v)} />
                  <Bar dataKey="Receitas" fill="#1F56B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Gastos" fill="#C9A23A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Transactions list */}
      <div className="overflow-hidden rounded-2xl border border-[#B9C8DD] bg-gradient-to-b from-[#E7EDF5] via-[#EEF3F9] to-[#F6F9FD] shadow-[0_10px_24px_rgba(16,40,88,0.12)]" data-tour="finance-charts">
        <div className="relative border-b border-[#D6E0EF] bg-gradient-to-r from-[#DCE6F2] via-[#E4ECF6] to-[#EBF1F8] px-6 py-4 text-center">
          <Landmark className="pointer-events-none absolute -right-3 -top-6 h-24 w-24 text-[#5C6F95]/15" />
          <div className="mx-auto flex w-fit items-center gap-3 rounded-xl border border-[#D5B662]/35 bg-white/80 px-4 py-2 shadow-[0_6px_18px_rgba(19,51,109,0.12)]">
            <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-[#0F2A5F] via-[#1C4A98] to-[#C9A23A] text-white shadow-[0_6px_14px_rgba(15,42,95,0.35)]">
              <Landmark className="h-5 w-5" />
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-[#63D39A]" />
            </span>
            <div className="text-left">
              <h3 className="text-sm font-semibold text-[#163975]">Extrato recente</h3>
              <p className="mt-0.5 text-xs text-[#5C6F95]">Historico de gastos</p>
            </div>
          </div>
        </div>
        {isLoading ? (
          <p className="p-6 text-center text-sm text-[#5C6F95]">Carregando...</p>
        ) : (transactions || []).length === 0 ? (
          <p className="p-6 text-center text-sm text-[#5C6F95]">Nenhuma transação registrada. Clique em "Nova transação" para começar.</p>
        ) : (
          <ul className="divide-y divide-[#E8EEF9]">
            {(transactions || []).map((t: any) => (
              <li key={t.id} className="flex items-center justify-between px-6 py-4">
                <div className="min-w-0 flex-1 text-center">
                  <p className="truncate text-sm font-medium text-[#183A77]">
                    {t.description || "Sem descrição"}
                    {(t.categories as any)?.name && (
                      <span className={isMercadoCategory((t.categories as any)?.name) ? "ml-2 text-xs font-normal text-black" : "ml-2 text-xs font-normal text-[#5C6F95]"}>({(t.categories as any)?.name})</span>
                    )}
                  </p>
                  <p className="text-xs text-[#5C6F95]">
                    {new Date(t.transaction_date).toLocaleDateString("pt-BR")} · {PAYMENT_MODES.find((pm) => pm.value === t.payment_mode)?.label}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-semibold tabular-nums ${t.type === "income" ? "text-[#1F56B8]" : "text-[#B3272E]"}`}>
                    {t.type === "income" ? "+" : "-"}{fmt(Number(t.amount))}
                  </span>
                  <button
                    onClick={() => startEdit(t)}
                    className="rounded-lg p-1.5 text-[#5C6F95] transition-colors hover:bg-[#E9F0FF] hover:text-[#1F56B8]"
                    title="Editar"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(t.id)}
                    className="rounded-lg p-1.5 text-[#5C6F95] transition-colors hover:bg-[#FBEAEA] hover:text-[#B3272E]"
                    title="Excluir"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default FinanceTab;
