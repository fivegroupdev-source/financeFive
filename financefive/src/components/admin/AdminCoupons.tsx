import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2 } from "lucide-react";

const AdminCoupons = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({ code: "", discount_percent: "", plan_id: "", start_date: new Date().toISOString().split("T")[0], end_date: "" });

  const { data: plans = [] } = useQuery({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const { data } = await supabase.from("plans").select("*").order("name");
      return data || [];
    },
  });

  const { data: items = [] } = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: async () => {
      const { data } = await supabase.from("coupons").select("*, plans(name)").order("code");
      return data || [];
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("coupons").insert({
        code: f.code.toUpperCase(),
        discount_percent: parseFloat(f.discount_percent) || 0,
        plan_id: f.plan_id || null,
        start_date: f.start_date,
        end_date: f.end_date || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-coupons"] }); setF({ code: "", discount_percent: "", plan_id: "", start_date: new Date().toISOString().split("T")[0], end_date: "" }); toast({ title: "Cupom criado." }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const toggle = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("coupons").update({ is_active } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-coupons"] }); },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("coupons").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-coupons"] }); toast({ title: "Removido." }); },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-foreground">Cupons de Desconto</h2>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <input placeholder="Código do cupom *" value={f.code} onChange={(e) => setF(p => ({ ...p, code: e.target.value }))} required className="input-field" />
          <input type="number" step="0.01" placeholder="Desconto (%) *" value={f.discount_percent} onChange={(e) => setF(p => ({ ...p, discount_percent: e.target.value }))} required className="input-field" />
          <select value={f.plan_id} onChange={(e) => setF(p => ({ ...p, plan_id: e.target.value }))} className="input-field">
            <option value="">Todos os planos</option>
            {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Data início</label><input type="date" value={f.start_date} onChange={(e) => setF(p => ({ ...p, start_date: e.target.value }))} className="input-field" /></div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Data fim</label><input type="date" value={f.end_date} onChange={(e) => setF(p => ({ ...p, end_date: e.target.value }))} className="input-field" /></div>
        </div>
        <button type="submit" disabled={add.isPending} className="px-6 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all">Criar cupom</button>
      </form>
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <ul className="divide-y divide-border">
          {items.map((c: any) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <span className="font-mono font-bold">{c.code}</span>
                <span className="text-muted-foreground ml-2">{Number(c.discount_percent)}% off</span>
                {(c as any).plans?.name && <span className="text-muted-foreground ml-1">· {(c as any).plans.name}</span>}
                {!c.is_active && <span className="ml-2 text-xs text-destructive">(inativo)</span>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => toggle.mutate({ id: c.id, is_active: !c.is_active })} className="px-3 py-1 text-xs rounded-lg border border-border hover:bg-muted transition-colors">
                  {c.is_active ? "Desativar" : "Ativar"}
                </button>
                <button onClick={() => del.mutate(c.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AdminCoupons;
