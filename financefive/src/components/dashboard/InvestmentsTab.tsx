import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import ForecastTab from "./ForecastTab";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, TrendingUp, TrendingDown, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import FixedIncomeChart from "./FixedIncomeChart";

interface InvestmentsTabProps {
  showValues: boolean;
}

type SubTab = "forecast" | "fixed" | "stocks" | "options";

const SUB_TABS: { id: SubTab; label: string }[] = [
  { id: "forecast", label: "Previsão" },
  { id: "fixed", label: "Renda Fixa" },
  { id: "stocks", label: "Ações" },
  { id: "options", label: "Opções" },
];

const InvestmentsTab = ({ showValues }: InvestmentsTabProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<SubTab>("forecast");
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);

  const fmt = (v: number) =>
    showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "••••••";
  const fmtPct = (v: number) =>
    showValues ? `${v.toFixed(2)}%` : "••••";

  const { data: fixedIncome = [] } = useQuery({
    queryKey: ["fixed-income", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("fixed_income_investments").select("*").order("start_date", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  const { data: stocks = [] } = useQuery({
    queryKey: ["stocks", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("stock_investments").select("*, stock_exits(*)").order("start_date", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  const { data: options = [] } = useQuery({
    queryKey: ["options", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("options_investments").select("*").order("entry_date", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  const totalFixed = fixedIncome.reduce((s: number, i: any) => s + Number(i.amount || 0), 0);
  const totalStocks = stocks.reduce((s: number, i: any) => {
    const exitedQty = (i.stock_exits || []).reduce((eq: number, e: any) => eq + Number(e.exit_quantity || 0), 0);
    const remainingQty = Number(i.quantity || 0) - exitedQty;
    return s + remainingQty * Number(i.buy_price || 0);
  }, 0);
  const totalOptions = options.reduce((s: number, i: any) => s + Number(i.premium || 0) * Number(i.quantity || 0), 0);

  const allocationData = [
    { name: "Renda Fixa", value: totalFixed, color: "hsl(235, 85%, 30%)" },
    { name: "Ações", value: totalStocks, color: "hsl(262, 47%, 47%)" },
    { name: "Opções", value: totalOptions, color: "hsl(45, 100%, 51%)" },
  ];
  const hasInvestments = totalFixed > 0 || totalStocks > 0 || totalOptions > 0;

  const handleEdit = (item: any) => {
    setEditingItem(item);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingItem(null);
  };

  const handleNewInvestmentClick = () => {
    toast({
      title: "Em breve estaremos disponivel",
    });
  };

  return (
    <div className="space-y-6" data-tour="investments-section">
      <div className="flex items-center justify-between rounded-[24px] border border-[#D4AF37] bg-gradient-to-r from-[#FFF9E6] via-[#FFF3C4] to-[#FFE28A] p-4 shadow-[0_10px_24px_rgba(212,175,55,0.18)]">
        <div>
          <h2 className="text-xl font-display font-bold text-[#5B4200]">Investimentos</h2>
          <p className="text-sm text-[#8C6A1A] mt-1">Sua carteira com cara de missão e estilo.</p>
        </div>
        <button
          onClick={handleNewInvestmentClick}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#123A5E] text-white text-sm font-semibold shadow-[0_6px_0_#0C2742,0_10px_18px_rgba(18,58,94,0.18)] hover:-translate-y-0.5 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" /> Novo investimento
        </button>
      </div>

      <div className="flex gap-1 bg-[#F7F3E8] p-1 rounded-xl border border-[#D4AF37] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setSubTab(t.id); handleCloseForm(); }}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
              subTab === t.id ? "bg-[#123A5E] text-white shadow-[0_4px_10px_rgba(18,58,94,0.15)]" : "text-[#6D5A24] hover:bg-white/70 hover:text-[#123A5E]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {showForm && subTab === "fixed" && <FixedIncomeForm userId={user!.id} qc={qc} toast={toast} onClose={handleCloseForm} editing={editingItem} />}
      {showForm && subTab === "stocks" && <StockForm userId={user!.id} qc={qc} toast={toast} onClose={handleCloseForm} editing={editingItem} />}
      {showForm && subTab === "options" && <OptionsForm userId={user!.id} qc={qc} toast={toast} onClose={handleCloseForm} editing={editingItem} />}

      {subTab === "forecast" && <ForecastTab showValues={showValues} />}

      {subTab !== "forecast" && hasInvestments && (
        <div className="bg-gradient-to-br from-[#FFFDF7] via-[#FFF6D8] to-[#FFEAA8] border border-[#D4AF37] rounded-[24px] p-6 shadow-[0_12px_30px_rgba(212,175,55,0.16)]">
          <h3 className="text-sm font-semibold text-[#6B4C00] mb-4">Montante por categoria</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={allocationData} barSize={48}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(210, 20%, 88%)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => showValues ? `${(v / 1000).toFixed(0)}k` : "••"} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                {allocationData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {subTab === "fixed" && <FixedIncomeChart showValues={showValues} investments={fixedIncome} />}
      {subTab === "fixed" && <FixedIncomeList data={fixedIncome} fmt={fmt} fmtPct={fmtPct} userId={user!.id} qc={qc} toast={toast} onEdit={handleEdit} />}
      {subTab === "stocks" && <StockList data={stocks} fmt={fmt} userId={user!.id} qc={qc} toast={toast} onEdit={handleEdit} />}
      {subTab === "options" && <OptionsList data={options} fmt={fmt} userId={user!.id} qc={qc} toast={toast} onEdit={handleEdit} />}
    </div>
  );
};

// ============ FORMS ============

function FixedIncomeForm({ userId, qc, toast, onClose, editing }: { userId: string; qc: any; toast: any; onClose: () => void; editing?: any }) {
  const [f, setF] = useState({
    broker: editing?.broker || "",
    asset_name: editing?.asset_name || "",
    amount: editing ? String(editing.amount) : "",
    rate_annual: editing ? String(editing.rate_annual) : "",
    start_date: editing?.start_date || "",
    end_date: editing?.end_date || "",
    description: editing?.description || "",
    linked_to: editing?.linked_to || "",
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        broker: f.broker,
        asset_name: f.asset_name,
        amount: parseFloat(f.amount),
        rate_annual: parseFloat(f.rate_annual),
        start_date: f.start_date,
        end_date: f.end_date,
        description: f.description || null,
        linked_to: f.linked_to || null,
      };
      if (editing) {
        const { error } = await supabase.from("fixed_income_investments").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("fixed_income_investments").insert({ ...payload, user_id: userId });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fixed-income"] }); toast({ title: editing ? "Renda Fixa atualizada!" : "Renda Fixa adicionada!" }); onClose(); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="bg-card border border-border rounded-2xl p-6 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">{editing ? "Editar Renda Fixa" : "Nova Renda Fixa"}</h3>
      <div className="grid sm:grid-cols-2 gap-4">
        <input placeholder="Banco/Corretora *" value={f.broker} onChange={(e) => setF(p => ({ ...p, broker: e.target.value }))} required className="input-field" />
        <input placeholder="Ativo *" value={f.asset_name} onChange={(e) => setF(p => ({ ...p, asset_name: e.target.value }))} required className="input-field" />
        <input type="number" step="0.01" placeholder="Valor investido (R$) *" value={f.amount} onChange={(e) => setF(p => ({ ...p, amount: e.target.value }))} required className="input-field" />
        <input type="number" step="0.01" placeholder="Taxa (% a.a.) *" value={f.rate_annual} onChange={(e) => setF(p => ({ ...p, rate_annual: e.target.value }))} required className="input-field" />
        <select value={f.linked_to} onChange={(e) => setF(p => ({ ...p, linked_to: e.target.value }))} className="input-field">
          <option value="">Atrelado a (opcional)</option>
          <option value="Selic">Selic</option>
          <option value="CDI">CDI</option>
          <option value="IPCA">IPCA</option>
        </select>
        <div className="space-y-1"><label className="text-xs text-muted-foreground">Data início *</label><input type="date" value={f.start_date} onChange={(e) => setF(p => ({ ...p, start_date: e.target.value }))} required className="input-field" /></div>
        <div className="space-y-1"><label className="text-xs text-muted-foreground">Data retirada *</label><input type="date" value={f.end_date} onChange={(e) => setF(p => ({ ...p, end_date: e.target.value }))} required className="input-field" /></div>
      </div>
      <input placeholder="Descrição (opcional)" value={f.description} onChange={(e) => setF(p => ({ ...p, description: e.target.value }))} className="input-field w-full" />
      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="flex-1 py-3 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
        <button type="submit" disabled={mutation.isPending} className="flex-1 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97] disabled:opacity-50">
          {mutation.isPending ? "Salvando..." : editing ? "Atualizar" : "Salvar"}
        </button>
      </div>
    </form>
  );
}

function StockForm({ userId, qc, toast, onClose, editing }: { userId: string; qc: any; toast: any; onClose: () => void; editing?: any }) {
  const existingExits = editing?.stock_exits || [];
  const [f, setF] = useState({
    broker: editing?.broker || "",
    asset_name: editing?.asset_name || "",
    buy_price: editing ? String(editing.buy_price) : "",
    quantity: editing ? String(editing.quantity) : "",
    start_date: editing?.start_date || "",
    description: editing?.description || "",
    num_exits: editing ? String(editing.num_exits || existingExits.length) : "0",
  });
  const [exits, setExits] = useState<{ date: string; price: string; quantity: string }[]>(
    existingExits.map((ex: any) => ({ date: ex.exit_date, price: String(ex.exit_price), quantity: String(ex.exit_quantity) }))
  );

  const numExits = parseInt(f.num_exits) || 0;
  if (exits.length < numExits) setExits([...exits, ...Array(numExits - exits.length).fill({ date: "", price: "", quantity: "" })]);
  if (exits.length > numExits) setExits(exits.slice(0, numExits));

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        broker: f.broker,
        asset_name: f.asset_name,
        buy_price: parseFloat(f.buy_price),
        quantity: parseFloat(f.quantity),
        start_date: f.start_date,
        description: f.description || null,
        num_exits: numExits,
      };
      if (editing) {
        const { error } = await supabase.from("stock_investments").update(payload).eq("id", editing.id);
        if (error) throw error;
        // Delete old exits and re-insert
        await supabase.from("stock_exits").delete().eq("stock_investment_id", editing.id);
        if (numExits > 0) {
          const exitRows = exits.filter(ex => ex.date && ex.price && ex.quantity).map(ex => ({
            stock_investment_id: editing.id,
            exit_date: ex.date,
            exit_price: parseFloat(ex.price),
            exit_quantity: parseFloat(ex.quantity),
          }));
          if (exitRows.length > 0) {
            const { error: exError } = await supabase.from("stock_exits").insert(exitRows);
            if (exError) throw exError;
          }
        }
      } else {
        const { data, error } = await supabase.from("stock_investments").insert({ ...payload, user_id: userId }).select("id").single();
        if (error) throw error;
        if (numExits > 0 && data) {
          const exitRows = exits.filter(ex => ex.date && ex.price && ex.quantity).map(ex => ({
            stock_investment_id: data.id,
            exit_date: ex.date,
            exit_price: parseFloat(ex.price),
            exit_quantity: parseFloat(ex.quantity),
          }));
          if (exitRows.length > 0) {
            const { error: exError } = await supabase.from("stock_exits").insert(exitRows);
            if (exError) throw exError;
          }
        }
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["stocks"] }); toast({ title: editing ? "Ação atualizada!" : "Ação adicionada!" }); onClose(); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const updateExit = (i: number, field: string, value: string) => {
    setExits(prev => prev.map((ex, idx) => idx === i ? { ...ex, [field]: value } : ex));
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="bg-card border border-border rounded-2xl p-6 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">{editing ? "Editar Ação" : "Nova Ação"}</h3>
      <div className="grid sm:grid-cols-2 gap-4">
        <input placeholder="Banco/Corretora *" value={f.broker} onChange={(e) => setF(p => ({ ...p, broker: e.target.value }))} required className="input-field" />
        <input placeholder="Ativo (ex: PETR4) *" value={f.asset_name} onChange={(e) => setF(p => ({ ...p, asset_name: e.target.value }))} required className="input-field" />
        <input type="number" step="0.01" placeholder="Valor de compra (R$) *" value={f.buy_price} onChange={(e) => setF(p => ({ ...p, buy_price: e.target.value }))} required className="input-field" />
        <input type="number" step="1" placeholder="Quantidade *" value={f.quantity} onChange={(e) => setF(p => ({ ...p, quantity: e.target.value }))} required className="input-field" />
        <div className="space-y-1"><label className="text-xs text-muted-foreground">Data de compra *</label><input type="date" value={f.start_date} onChange={(e) => setF(p => ({ ...p, start_date: e.target.value }))} required className="input-field" /></div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Quantas saídas *</label>
          <select value={f.num_exits} onChange={(e) => setF(p => ({ ...p, num_exits: e.target.value }))} className="input-field">
            {[0, 1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </div>
      <input placeholder="Descrição (opcional)" value={f.description} onChange={(e) => setF(p => ({ ...p, description: e.target.value }))} className="input-field w-full" />

      {exits.map((ex, i) => (
        <div key={i} className="grid sm:grid-cols-3 gap-3 p-3 bg-muted rounded-lg">
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Data saída {i + 1} *</label><input type="date" value={ex.date} onChange={(e) => updateExit(i, "date", e.target.value)} required className="input-field" /></div>
          <input type="number" step="0.01" placeholder={`Valor saída ${i + 1} *`} value={ex.price} onChange={(e) => updateExit(i, "price", e.target.value)} required className="input-field" />
          <input type="number" step="1" placeholder={`Qtd saída ${i + 1} *`} value={ex.quantity} onChange={(e) => updateExit(i, "quantity", e.target.value)} required className="input-field" />
        </div>
      ))}

      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="flex-1 py-3 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
        <button type="submit" disabled={mutation.isPending} className="flex-1 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97] disabled:opacity-50">
          {mutation.isPending ? "Salvando..." : editing ? "Atualizar" : "Salvar"}
        </button>
      </div>
    </form>
  );
}

function OptionsForm({ userId, qc, toast, onClose, editing }: { userId: string; qc: any; toast: any; onClose: () => void; editing?: any }) {
  const [f, setF] = useState({
    broker: editing?.broker || "",
    strategy: (editing?.strategy || "venda_put") as "venda_put" | "venda_call" | "compra_put" | "compra_call",
    primary_asset: editing?.primary_asset || "",
    strike: editing ? String(editing.strike) : "",
    premium: editing ? String(editing.premium) : "",
    quantity: editing ? String(editing.quantity) : "",
    entry_date: editing?.entry_date || "",
    expiration_date: editing?.expiration_date || "",
    description: editing?.description || "",
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        broker: f.broker,
        strategy: f.strategy,
        primary_asset: f.primary_asset || null,
        strike: parseFloat(f.strike),
        premium: parseFloat(f.premium),
        quantity: parseFloat(f.quantity),
        entry_date: f.entry_date,
        expiration_date: f.expiration_date,
        exit_date: null,
        exit_premium: null,
        description: f.description || null,
      };

      // Find or awareness of "Investimento" category
      const { data: investCat } = await supabase
        .from("categories")
        .select("id")
        .eq("name", "Investimento")
        .limit(1);
      const categoryId = investCat?.[0]?.id || null;

      const totalAmount = parseFloat(f.premium) * parseFloat(f.quantity);
      const isVenda = f.strategy.startsWith("venda_");
      const transType = isVenda ? "income" : "expense";
      const stratLabel = f.strategy === "venda_put" ? "Venda PUT" : f.strategy === "venda_call" ? "Venda CALL" : f.strategy === "compra_put" ? "Compra PUT" : "Compra CALL";
      const transDescription = `Opção ${stratLabel}${f.primary_asset ? ` · ${f.primary_asset}` : ""} · ${f.broker}`;

      if (editing) {
        const { error } = await supabase.from("options_investments").update(payload).eq("id", editing.id);
        if (error) throw error;
        // Update linked transaction
        const { data: existingTx } = await (supabase.from("transactions").select("id") as any).eq("option_investment_id", editing.id).limit(1);
        if (existingTx && existingTx.length > 0) {
          await supabase.from("transactions").update({
            type: transType,
            amount: totalAmount,
            description: transDescription,
            category_id: categoryId,
            transaction_date: f.entry_date,
          } as any).eq("id", existingTx[0].id);
        }
      } else {
        const { data: inserted, error } = await supabase.from("options_investments").insert({ ...payload, user_id: userId }).select("id").single();
        if (error) throw error;
        // Auto-create linked transaction
        await supabase.from("transactions").insert({
          user_id: userId,
          type: transType,
          amount: totalAmount,
          description: transDescription,
          category_id: categoryId,
          payment_mode: "transfer",
          transaction_date: f.entry_date,
          option_investment_id: inserted.id,
        } as any);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["options"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["transaction-summary"] });
      toast({ title: editing ? "Opção atualizada!" : "Opção adicionada!" });
      onClose();
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="bg-card border border-border rounded-2xl p-6 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">{editing ? "Editar Opção" : "Nova Opção"}</h3>
      <div className="grid sm:grid-cols-2 gap-4">
        <input placeholder="Banco/Corretora *" value={f.broker} onChange={(e) => setF(p => ({ ...p, broker: e.target.value }))} required className="input-field" />
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Estratégia *</label>
           <select value={f.strategy} onChange={(e) => setF(p => ({ ...p, strategy: e.target.value as any }))} className="input-field">
            <option value="venda_put">Venda de PUT</option>
            <option value="venda_call">Venda de CALL</option>
            <option value="compra_put">Compra de PUT</option>
            <option value="compra_call">Compra de CALL</option>
          </select>
        </div>
        <input placeholder="Ativo *" value={f.primary_asset} onChange={(e) => setF(p => ({ ...p, primary_asset: e.target.value }))} required className="input-field" />
        <input type="number" step="0.01" placeholder="Strike *" value={f.strike} onChange={(e) => setF(p => ({ ...p, strike: e.target.value }))} required className="input-field" />
        <input type="number" step="0.01" placeholder="Prêmio *" value={f.premium} onChange={(e) => setF(p => ({ ...p, premium: e.target.value }))} required className="input-field" />
        <input type="number" step="1" placeholder="Quantidade *" value={f.quantity} onChange={(e) => setF(p => ({ ...p, quantity: e.target.value }))} required className="input-field" />
        <div className="space-y-1"><label className="text-xs text-muted-foreground">Data da operação *</label><input type="date" value={f.entry_date} onChange={(e) => setF(p => ({ ...p, entry_date: e.target.value }))} required className="input-field" /></div>
        <div className="space-y-1"><label className="text-xs text-muted-foreground">Vencimento *</label><input type="date" value={f.expiration_date} onChange={(e) => setF(p => ({ ...p, expiration_date: e.target.value }))} required className="input-field" /></div>
      </div>
      <input placeholder="Descrição (opcional)" value={f.description} onChange={(e) => setF(p => ({ ...p, description: e.target.value }))} className="input-field w-full" />
      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="flex-1 py-3 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
        <button type="submit" disabled={mutation.isPending} className="flex-1 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97] disabled:opacity-50">
          {mutation.isPending ? "Salvando..." : editing ? "Atualizar" : "Salvar"}
        </button>
      </div>
    </form>
  );
}

// ============ LISTS ============

function FixedIncomeList({ data, fmt, fmtPct, userId, qc, toast, onEdit }: any) {
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("fixed_income_investments").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fixed-income"] }); toast({ title: "Removido." }); },
  });

  if (!data.length) return <EmptyState label="Nenhum investimento de Renda Fixa cadastrado." />;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-border">
        <h3 className="text-sm font-medium text-muted-foreground">Renda Fixa</h3>
      </div>
      <ul className="divide-y divide-border">
        {data.map((item: any) => (
          <li key={item.id} className="px-6 py-4 flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">{item.asset_name} <span className="text-muted-foreground font-normal">· {item.broker}</span></p>
              <p className="text-xs text-muted-foreground">
                {new Date(item.start_date).toLocaleDateString("pt-BR")} → {new Date(item.end_date).toLocaleDateString("pt-BR")} · Taxa: {fmtPct(Number(item.rate_annual))} a.a.{item.linked_to ? ` · ${item.linked_to}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tabular-nums text-foreground">{fmt(Number(item.amount))}</span>
              <button onClick={() => onEdit(item)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Editar">
                <Pencil className="w-4 h-4" />
              </button>
              <button onClick={() => del.mutate(item.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="Excluir">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StockList({ data, fmt, userId, qc, toast, onEdit }: any) {
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("stock_investments").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["stocks"] }); toast({ title: "Removido." }); },
  });

  if (!data.length) return <EmptyState label="Nenhum investimento em Ações cadastrado." />;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-border">
        <h3 className="text-sm font-medium text-muted-foreground">Ações</h3>
      </div>
      <ul className="divide-y divide-border">
        {data.map((item: any) => {
          const totalBuy = Number(item.buy_price) * Number(item.quantity);
          const totalSold = (item.stock_exits || []).reduce((s: number, ex: any) => s + Number(ex.exit_price) * Number(ex.exit_quantity), 0);
          const soldQty = (item.stock_exits || []).reduce((s: number, ex: any) => s + Number(ex.exit_quantity), 0);
          const remainingQty = Number(item.quantity) - soldQty;
          const profit = totalSold - (Number(item.buy_price) * soldQty);
          const isPositive = profit >= 0;

          return (
            <li key={item.id} className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{item.asset_name} <span className="text-muted-foreground font-normal">· {item.broker}</span></p>
                  <p className="text-xs text-muted-foreground">
                    Compra: {fmt(Number(item.buy_price))} × {Number(item.quantity)} = {fmt(totalBuy)} · Restante: {remainingQty}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {soldQty > 0 && (
                    <span className={`flex items-center gap-1 text-sm font-semibold tabular-nums ${isPositive ? "text-secondary" : "text-destructive"}`}>
                      {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                      {fmt(Math.abs(profit))}
                    </span>
                  )}
                  <button onClick={() => onEdit(item)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Editar">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => del.mutate(item.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="Excluir">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {(item.stock_exits || []).length > 0 && (
                <div className="mt-2 pl-4 border-l-2 border-border space-y-1">
                  {item.stock_exits.map((ex: any, i: number) => (
                    <p key={ex.id} className="text-xs text-muted-foreground">
                      Saída {i + 1}: {new Date(ex.exit_date).toLocaleDateString("pt-BR")} · {fmt(Number(ex.exit_price))} × {Number(ex.exit_quantity)}
                    </p>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function OptionsList({ data, fmt, userId, qc, toast, onEdit }: any) {
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("options_investments").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["options"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["transaction-summary"] });
      toast({ title: "Removido." });
    },
  });

  if (!data.length) return <EmptyState label="Nenhum investimento em Opções cadastrado." />;

  const getStratLabel = (s: string) => {
    switch (s) {
      case "venda_put": return "Venda PUT";
      case "venda_call": return "Venda CALL";
      case "compra_put": return "Compra PUT";
      case "compra_call": return "Compra CALL";
      default: return s;
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-border">
        <h3 className="text-sm font-medium text-muted-foreground">Opções</h3>
      </div>
      <ul className="divide-y divide-border">
        {data.map((item: any) => {
          const entryTotal = Number(item.premium) * Number(item.quantity);
          const exitTotal = item.exit_premium ? Number(item.exit_premium) * Number(item.quantity) : 0;
          const profit = entryTotal - exitTotal;
          const stratLabel = getStratLabel(item.strategy);

          return (
            <li key={item.id} className="px-6 py-4 flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">
                  {stratLabel} {item.primary_asset && `· ${item.primary_asset}`} <span className="text-muted-foreground font-normal">· {item.broker}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Strike: {fmt(Number(item.strike))} · Prêmio: {fmt(Number(item.premium))} × {Number(item.quantity)} · Venc: {new Date(item.expiration_date).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {item.exit_premium != null && (
                  <span className={`text-sm font-semibold tabular-nums ${profit >= 0 ? "text-secondary" : "text-destructive"}`}>
                    {profit >= 0 ? "+" : "-"}{fmt(Math.abs(profit))}
                  </span>
                )}
                <button onClick={() => onEdit(item)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Editar">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={() => del.mutate(item.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="Excluir">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-8 text-center">
      <p className="text-muted-foreground text-sm">{label}</p>
    </div>
  );
}

export default InvestmentsTab;
