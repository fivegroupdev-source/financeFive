import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Upload, Loader2 } from "lucide-react";

const AdminAvatars = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ name: "", group_type: "quiz_points", min_points: "", min_annual_return: "", min_capital: "", min_goals_achieved: "" });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const { data: items = [] } = useQuery({
    queryKey: ["admin-avatars"],
    queryFn: async () => {
      const { data } = await supabase.from("avatars").select("*").order("min_points");
      return data || [];
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Selecione um arquivo de imagem.", variant: "destructive" });
      return;
    }
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const uploadImage = async (file: File): Promise<string> => {
    const ext = file.name.split(".").pop() || "png";
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(fileName, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) throw error;
    const { data } = supabase.storage.from("avatars").getPublicUrl(fileName);
    return data.publicUrl;
  };

  const add = useMutation({
    mutationFn: async () => {
      let imageUrl: string | null = null;
      if (imageFile) {
        imageUrl = await uploadImage(imageFile);
      }
      const { error } = await supabase.from("avatars").insert({
        name: f.name,
        group_type: f.group_type,
        min_points: parseInt(f.min_points) || 0,
        min_annual_return: f.min_annual_return ? parseFloat(f.min_annual_return) : null,
        min_capital: f.min_capital ? parseFloat(f.min_capital) : null,
        min_goals_achieved: f.min_goals_achieved ? parseInt(f.min_goals_achieved) : null,
        image_url: imageUrl,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-avatars"] });
      setF({ name: "", group_type: "quiz_points", min_points: "", min_annual_return: "", min_capital: "", min_goals_achieved: "" });
      setImageFile(null);
      setPreviewUrl(null);
      if (fileRef.current) fileRef.current.value = "";
      toast({ title: "Avatar criado." });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("avatars").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-avatars"] }); toast({ title: "Removido." }); },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-foreground">Avatares / Conquistas</h2>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <input placeholder="Nome do avatar *" value={f.name} onChange={(e) => setF(p => ({ ...p, name: e.target.value }))} required className="input-field" />
          <select value={f.group_type} onChange={(e) => setF(p => ({ ...p, group_type: e.target.value }))} className="input-field">
            <option value="quiz_points">Pontuação Quiz</option>
            <option value="annual_return">% Rendimento Anual</option>
            <option value="independence">Independência Financeira (Metas)</option>
          </select>
          {f.group_type === "quiz_points" && (
            <input type="number" placeholder="Pontuação mínima" value={f.min_points} onChange={(e) => setF(p => ({ ...p, min_points: e.target.value }))} className="input-field" />
          )}
          {f.group_type === "annual_return" && (
            <input type="number" step="0.01" placeholder="Retorno mínimo (%)" value={f.min_annual_return} onChange={(e) => setF(p => ({ ...p, min_annual_return: e.target.value }))} className="input-field" />
          )}
          {f.group_type === "independence" && (
            <input type="number" placeholder="Qtd metas mensais atingidas" value={f.min_goals_achieved} onChange={(e) => setF(p => ({ ...p, min_goals_achieved: e.target.value }))} className="input-field" />
          )}
        </div>

        {/* Image upload */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Imagem do avatar</label>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-muted text-sm text-foreground hover:bg-muted/80 transition-colors"
            >
              <Upload className="w-4 h-4" />
              {imageFile ? "Trocar imagem" : "Escolher imagem"}
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            {previewUrl && (
              <img src={previewUrl} alt="Preview" className="w-12 h-12 rounded-full object-cover border border-border" />
            )}
            {imageFile && <span className="text-xs text-muted-foreground truncate max-w-[200px]">{imageFile.name}</span>}
          </div>
        </div>

        <button type="submit" disabled={add.isPending} className="px-6 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all flex items-center gap-2">
          {add.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
          Criar avatar
        </button>
      </form>
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <ul className="divide-y divide-border">
          {items.map((a: any) => (
            <li key={a.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                {a.image_url ? (
                  <img src={a.image_url} alt={a.name} className="w-10 h-10 rounded-full object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">AV</div>
                )}
                <div>
                  <p className="font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.group_type === "quiz_points" ? `${a.min_points} pts` : a.group_type === "independence" ? `${a.min_goals_achieved || 0} metas mensais` : `${a.min_annual_return}% retorno`}
                  </p>
                </div>
              </div>
              <button onClick={() => del.mutate(a.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AdminAvatars;
