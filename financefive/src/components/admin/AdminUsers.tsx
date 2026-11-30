import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Ban, CheckCircle, Pencil, X, Save } from "lucide-react";

const AdminUsers = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ full_name: "", date_of_birth: "", plan: "" });

  const { data: profiles = [], isLoading } = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
      return data || [];
    },
  });

  const { data: roles = [] } = useQuery({
    queryKey: ["admin-roles"],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("*");
      return data || [];
    },
  });

  const toggleBlock = useMutation({
    mutationFn: async ({ id, blocked }: { id: string; blocked: boolean }) => {
      const { error } = await supabase.from("profiles").update({ is_blocked: blocked } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, { blocked }) => {
      qc.invalidateQueries({ queryKey: ["admin-profiles"] });
      toast({ title: blocked ? "Usuário bloqueado." : "Usuário desbloqueado." });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const updateUser = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { error } = await supabase.from("profiles").update({
        full_name: editForm.full_name,
        date_of_birth: editForm.date_of_birth,
        plan: editForm.plan,
      } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-profiles"] });
      setEditingId(null);
      toast({ title: "Dados atualizados." });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const startEdit = (p: any) => {
    setEditingId(p.id);
    setEditForm({ full_name: p.full_name, date_of_birth: p.date_of_birth, plan: p.plan });
  };

  const getUserRole = (userId: string) => {
    const r = roles.find((r: any) => r.user_id === userId);
    return r ? (r as any).role : "—";
  };

  if (isLoading) return <p className="text-muted-foreground text-sm">Carregando...</p>;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-foreground">Gestão de Usuários</h2>
      <div className="bg-card border border-border rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Nascimento</th>
              <th className="px-4 py-3">Perfil</th>
              <th className="px-4 py-3">Plano</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Desde</th>
              <th className="px-4 py-3">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {profiles.map((p: any) => {
              const isEditing = editingId === p.id;
              const role = getUserRole(p.user_id);
              if (role === "admin") return null; // Don't show admin in user list

              return (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <input value={editForm.full_name} onChange={(e) => setEditForm(f => ({ ...f, full_name: e.target.value }))} className="input-field py-1 px-2 text-xs w-full" />
                    ) : (
                      <span className="font-medium">{p.full_name}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <input type="date" value={editForm.date_of_birth} onChange={(e) => setEditForm(f => ({ ...f, date_of_birth: e.target.value }))} className="input-field py-1 px-2 text-xs" />
                    ) : (
                      new Date(p.date_of_birth).toLocaleDateString("pt-BR")
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize">{role}</td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <select value={editForm.plan} onChange={(e) => setEditForm(f => ({ ...f, plan: e.target.value }))} className="input-field py-1 px-2 text-xs">
                        <option value="free">Free</option>
                        <option value="individual">Individual</option>
                        <option value="familia">Família</option>
                      </select>
                    ) : (
                      <span className="capitalize">{p.plan}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {p.is_blocked ? (
                      <span className="inline-flex items-center gap-1 text-xs text-destructive font-medium"><Ban className="w-3 h-3" /> Bloqueado</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium"><CheckCircle className="w-3 h-3" /> Ativo</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{new Date(p.created_at).toLocaleDateString("pt-BR")}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {isEditing ? (
                        <>
                          <button onClick={() => updateUser.mutate({ id: p.id })} className="p-1.5 rounded-lg text-primary hover:bg-primary/10 transition-colors" title="Salvar"><Save className="w-4 h-4" /></button>
                          <button onClick={() => setEditingId(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors" title="Cancelar"><X className="w-4 h-4" /></button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => startEdit(p)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Editar"><Pencil className="w-4 h-4" /></button>
                          <button
                            onClick={() => toggleBlock.mutate({ id: p.id, blocked: !p.is_blocked })}
                            className={`p-1.5 rounded-lg transition-colors ${p.is_blocked ? "text-emerald-600 hover:bg-emerald-50" : "text-destructive hover:bg-destructive/10"}`}
                            title={p.is_blocked ? "Desbloquear" : "Bloquear"}
                          >
                            {p.is_blocked ? <CheckCircle className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminUsers;
