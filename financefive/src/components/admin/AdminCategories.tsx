import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2 } from "lucide-react";

const AdminCategories = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [type, setType] = useState("expense");
  const [icon, setIcon] = useState("");

  const { data: items = [] } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const { data } = await supabase.from("categories").select("*").order("name");
      return data || [];
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("categories").insert({ name, type, icon: icon || null });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-categories"] }); setName(""); setIcon(""); toast({ title: "Categoria criada." }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-categories"] }); toast({ title: "Removido." }); },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-foreground">Categorias (Gastos/Receitas)</h2>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="flex flex-wrap gap-3 items-end">
        <input placeholder="Nome *" value={name} onChange={(e) => setName(e.target.value)} required className="input-field flex-1 min-w-[150px]" />
        <select value={type} onChange={(e) => setType(e.target.value)} className="input-field w-36">
          <option value="expense">Gasto</option>
          <option value="income">Receita</option>
        </select>
        <input placeholder="Ícone (emoji)" value={icon} onChange={(e) => setIcon(e.target.value)} className="input-field w-24" />
        <button type="submit" disabled={add.isPending} className="px-4 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all"><Plus className="w-4 h-4" /></button>
      </form>
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <ul className="divide-y divide-border">
          {items.map((c: any) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <span>{c.icon} {c.name} <span className="text-muted-foreground text-xs">({c.type === "expense" ? "Gasto" : "Receita"})</span></span>
              <button onClick={() => del.mutate(c.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AdminCategories;
