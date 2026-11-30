import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2 } from "lucide-react";

const AdminPlans = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", start_date: new Date().toISOString().split("T")[0], period: "monthly", price: "" });

  const { data: items = [] } = useQuery({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const { data } = await supabase.from("plans").select("*").order("name");
      return data || [];
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("plans").insert({
        name: f.name, start_date: f.start_date, period: f.period, price: parseFloat(f.price) || 0,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-plans"] }); setF({ name: "", start_date: new Date().toISOString().split("T")[0], period: "monthly", price: "" }); toast({ title: "Plano criado." }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const toggle = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("plans").update({ is_active } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-plans"] }); toast({ title: "Atualizado." }); },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("plans").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-plans"] }); toast({ title: "Removido." }); },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-foreground">Planos</h2>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <input placeholder="Nome do plano *" value={f.name} onChange={(e) => setF(p => ({ ...p, name: e.target.value }))} required className="input-field" />
          <input type="number" step="0.01" placeholder="Valor (R$)" value={f.price} onChange={(e) => setF(p => ({ ...p, price: e.target.value }))} className="input-field" />
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Data início</label><input type="date" value={f.start_date} onChange={(e) => setF(p => ({ ...p, start_date: e.target.value }))} className="input-field" /></div>
          <select value={f.period} onChange={(e) => setF(p => ({ ...p, period: e.target.value }))} className="input-field">
            <option value="monthly">Mensal</option>
            <option value="trimestral">Trimestral</option>
            <option value="anual">Anual</option>
          </select>
        </div>
        <button type="submit" disabled={add.isPending} className="px-6 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all">Criar plano</button>
      </form>
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <ul className="divide-y divide-border">
          {items.map((p: any) => (
            <li key={p.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <span className="font-medium">{p.name}</span>
                <span className="text-muted-foreground ml-2">R$ {Number(p.price).toFixed(2)} · {p.period}</span>
                {!p.is_active && <span className="ml-2 text-xs text-destructive">(inativo)</span>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => toggle.mutate({ id: p.id, is_active: !p.is_active })} className="px-3 py-1 text-xs rounded-lg border border-border hover:bg-muted transition-colors">
                  {p.is_active ? "Desativar" : "Ativar"}
                </button>
                <button onClick={() => del.mutate(p.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AdminPlans;
