import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Eye, UserPlus, Mail, Lock } from "lucide-react";
import DependentDetail from "./DependentDetail";

const DependentsSection = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [viewingDependent, setViewingDependent] = useState<string | null>(null);
  const [form, setForm] = useState({ full_name: "", date_of_birth: "", email: "", password: "" });

  const { data: dependents = [], isLoading } = useQuery({
    queryKey: ["dependents", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("dependents")
        .select("*")
        .eq("responsible_user_id", user!.id)
        .order("created_at");
      return data || [];
    },
    enabled: !!user,
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!form.full_name || !form.date_of_birth || !form.email || !form.password) {
        throw new Error("Preencha todos os campos obrigatórios.");
      }

      const birth = new Date(form.date_of_birth);
      const age = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
      if (age < 10) throw new Error("O dependente deve ter no mínimo 10 anos.");
      if (age >= 18) throw new Error("O dependente deve ser menor de 18 anos.");
      if (form.password.length < 6) throw new Error("A senha deve ter no mínimo 6 caracteres.");
      if (dependents.length >= 3) throw new Error("Limite de 3 dependentes atingido.");

      const { data, error } = await supabase.functions.invoke("create-dependent", {
        body: {
          full_name: form.full_name,
          date_of_birth: form.date_of_birth,
          email: form.email,
          password: form.password,
        },
      });

      if (error) throw new Error(error.message || "Erro ao cadastrar dependente.");
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dependents"] });
      setForm({ full_name: "", date_of_birth: "", email: "", password: "" });
      setShowForm(false);
      toast({ title: "Dependente cadastrado com sucesso!", description: "O dependente já pode acessar o sistema com o email e senha cadastrados." });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dependents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dependents"] });
      toast({ title: "Dependente removido." });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  if (viewingDependent) {
    const dep = dependents.find((d) => d.id === viewingDependent);
    if (dep) {
      return (
        <DependentDetail
          dependent={dep}
          onBack={() => setViewingDependent(null)}
        />
      );
    }
  }

  if (isLoading) return <p className="text-muted-foreground text-sm">Carregando dependentes...</p>;

  return (
    <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-bold text-foreground text-lg">
          Dependentes ({dependents.length}/3)
        </h3>
        {dependents.length < 3 && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors active:scale-95"
          >
            <UserPlus className="w-4 h-4" />
            Adicionar
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={(e) => { e.preventDefault(); addMutation.mutate(); }}
          className="bg-muted/50 rounded-xl p-4 space-y-3 border border-border"
        >
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Nome completo *</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Data de nascimento * (10-17 anos)</label>
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm((p) => ({ ...p, date_of_birth: e.target.value }))}
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email de acesso do dependente *</span>
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
              placeholder="email@exemplo.com"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              <span className="flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" /> Senha de acesso *</span>
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              required
              minLength={6}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            O dependente usará este email e senha para acessar o MSavy com sua própria conta.
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={addMutation.isPending}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors active:scale-95 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {addMutation.isPending ? "Cadastrando..." : "Cadastrar"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg bg-muted text-muted-foreground text-sm hover:bg-muted/80 transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {dependents.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          Nenhum dependente cadastrado. Adicione até 3 dependentes menores de idade (10-17 anos).
        </p>
      ) : (
        <div className="space-y-2">
          {dependents.map((dep) => {
            const age = Math.floor((Date.now() - new Date(dep.date_of_birth).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
            return (
              <div
                key={dep.id}
                className="flex items-center justify-between bg-muted/30 rounded-xl px-4 py-3 border border-border"
              >
                <div>
                  <p className="font-medium text-foreground text-sm">{dep.full_name}</p>
                  <p className="text-xs text-muted-foreground">{age} anos · {dep.points} pontos</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setViewingDependent(dep.id)}
                    className="p-2 rounded-lg hover:bg-accent/20 text-primary transition-colors"
                    title="Ver detalhes"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(dep.id)}
                    disabled={deleteMutation.isPending}
                    className="p-2 rounded-lg hover:bg-destructive/10 text-destructive transition-colors"
                    title="Remover"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DependentsSection;
