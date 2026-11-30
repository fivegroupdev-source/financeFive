import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2 } from "lucide-react";

const AdminFixedAssets = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState("");

  const { data: items = [] } = useQuery({
    queryKey: ["admin-fi-assets"],
    queryFn: async () => {
      const { data } = await supabase.from("fixed_income_assets").select("*").order("name");
      return data || [];
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("fixed_income_assets").insert({ name } as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-fi-assets"] }); setName(""); toast({ title: "Ativo criado." }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("fixed_income_assets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-fi-assets"] }); toast({ title: "Removido." }); },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-foreground">Ativos de Renda Fixa</h2>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="flex gap-3 items-end">
        <input placeholder="Nome do ativo (ex: CDB, LCI, Tesouro Selic) *" value={name} onChange={(e) => setName(e.target.value)} required className="input-field flex-1" />
        <button type="submit" disabled={add.isPending} className="px-4 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all"><Plus className="w-4 h-4" /></button>
      </form>
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <ul className="divide-y divide-border">
          {items.map((a: any) => (
            <li key={a.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <span>{a.name}</span>
              <button onClick={() => del.mutate(a.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AdminFixedAssets;
