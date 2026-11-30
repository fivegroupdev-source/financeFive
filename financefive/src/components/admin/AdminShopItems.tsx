import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Trash2 } from "lucide-react";

const CATEGORIES = [
  { value: "vestuario", label: "Vestuário" },
  { value: "pet", label: "Pet de Companhia" },
  { value: "fundo", label: "Fundo de Perfil" },
];

const LAYERS = [
  { value: "head", label: "Cabeça (bonés, laços)" },
  { value: "face", label: "Rosto (óculos)" },
  { value: "body", label: "Corpo (camisetas, saias)" },
  { value: "wrist", label: "Pulso (relógios)" },
  { value: "companion", label: "Companheiro (pet)" },
  { value: "background", label: "Fundo" },
];

const AdminShopItems = () => {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: items = [] } = useQuery({
    queryKey: ["admin-shop-items"],
    queryFn: async () => {
      const { data } = await supabase.from("shop_items").select("*").order("category").order("name");
      return data || [];
    },
  });

  const [form, setForm] = useState({ name: "", category: "vestuario", layer: "body", price: 10 });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const uploadImage = async (f: File) => {
    const ext = f.name.split(".").pop();
    const path = `shop/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, f);
    if (error) throw error;
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    return data.publicUrl;
  };

  const add = useMutation({
    mutationFn: async () => {
      let image_url: string | null = null;
      if (file) image_url = await uploadImage(file);
      const { error } = await supabase.from("shop_items").insert({
        name: form.name,
        category: form.category,
        layer: form.layer,
        price: form.price,
        image_url,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-shop-items"] });
      setForm({ name: "", category: "vestuario", layer: "body", price: 10 });
      setFile(null);
      setPreview(null);
      toast({ title: "Item criado!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("shop_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-shop-items"] });
      toast({ title: "Item removido!" });
    },
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("shop_items").update({ is_active: !is_active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-shop-items"] }),
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-foreground">Lojinha de Avatares</h2>

      <form
        onSubmit={(e) => { e.preventDefault(); add.mutate(); }}
        className="bg-card border border-border rounded-xl p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            placeholder="Nome do item"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            required
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Preço (estrelas)"
            value={form.price}
            onChange={(e) => setForm((p) => ({ ...p, price: Number(e.target.value) }))}
            min={1}
            required
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <select
            value={form.layer}
            onChange={(e) => setForm((p) => ({ ...p, layer: e.target.value }))}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {LAYERS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <label className="cursor-pointer px-3 py-2 rounded-lg border border-border bg-background text-sm hover:bg-muted transition-colors">
            {file ? "Trocar imagem" : "Selecionar imagem"}
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </label>
          {preview && <img src={preview} alt="preview" className="w-12 h-12 rounded object-contain border border-border" />}
        </div>

        <button
          type="submit"
          disabled={add.isPending || !form.name}
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        >
          {add.isPending ? "Salvando..." : "Adicionar Item"}
        </button>
      </form>

      <div className="space-y-2">
        {CATEGORIES.map((cat) => {
          const catItems = items.filter((i: any) => i.category === cat.value);
          if (catItems.length === 0) return null;
          return (
            <div key={cat.value} className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{cat.label}</h3>
              {catItems.map((item: any) => (
                <div key={item.id} className="flex items-center gap-3 bg-card border border-border rounded-lg p-3">
                  {item.image_url && <img src={item.image_url} alt={item.name} className="w-10 h-10 rounded object-contain" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {LAYERS.find((l) => l.value === item.layer)?.label} · ⭐ {item.price}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleActive.mutate({ id: item.id, is_active: item.is_active })}
                    className={`text-xs px-2 py-1 rounded ${item.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                  >
                    {item.is_active ? "Ativo" : "Inativo"}
                  </button>
                  <button onClick={() => del.mutate(item.id)} className="text-destructive hover:text-destructive/80">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AdminShopItems;
