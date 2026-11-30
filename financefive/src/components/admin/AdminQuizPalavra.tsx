import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Upload, FileSpreadsheet, AlertCircle, CheckCircle, Pencil, ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import * as XLSX from "xlsx";
import Papa from "papaparse";

interface CsvRow {
  enunciado: string;
  opcao_a: string;
  opcao_b: string;
  opcao_c: string;
  opcao_d: string;
  resposta_correta: string;
  explicacao: string;
}

const PAGE_SIZE = 20;

const emptyForm = {
  enunciado: "",
  opcao_a: "",
  opcao_b: "",
  opcao_c: "",
  opcao_d: "",
  resposta_correta: "",
  explicacao: "",
};

const AdminQuizPalavra = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [f, setF] = useState({ ...emptyForm });
  const [csvData, setCsvData] = useState<CsvRow[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [showCsvPreview, setShowCsvPreview] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [editQuestion, setEditQuestion] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ ...emptyForm });

  const { data: allQuestions = [] } = useQuery({
    queryKey: ["admin-quiz-palavra"],
    queryFn: async () => {
      const { data } = await supabase
        .from("quiz_palavra")
        .select("*")
        .order("created_at", { ascending: false });
      return data || [];
    },
  });

  const totalQuestions = allQuestions.length;
  const totalPages = Math.max(1, Math.ceil(totalQuestions / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const questions = allQuestions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageStart = (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, totalQuestions);

  const addOne = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("quiz_palavra").insert({
        enunciado: f.enunciado,
        opcao_a: f.opcao_a,
        opcao_b: f.opcao_b,
        opcao_c: f.opcao_c || null,
        opcao_d: f.opcao_d || null,
        resposta_correta: f.resposta_correta.toUpperCase(),
        explicacao: f.explicacao || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-palavra"] });
      setF({ ...emptyForm });
      toast({ title: "Frase adicionada!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from("quiz_palavra").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-quiz-palavra"] }); toast({ title: "Removido." }); },
  });

  const bulkDel = useMutation({
    mutationFn: async (ids: number[]) => {
      const { error } = await supabase.from("quiz_palavra").delete().in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-palavra"] });
      setSelected(new Set());
      toast({ title: "Frases removidas!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteAll = useMutation({
    mutationFn: async () => {
    const { error } = await supabase.from("quiz_palavra").delete().neq("id", 0);     
     if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-palavra"] });
      setSelected(new Set());
      setPage(1);
      toast({ title: "Todas as frases foram removidas!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const updateQuestion = useMutation({
    mutationFn: async () => {
      if (!editQuestion) return;
      const { error } = await supabase.from("quiz_palavra").update({
        enunciado: editForm.enunciado,
        opcao_a: editForm.opcao_a,
        opcao_b: editForm.opcao_b,
        opcao_c: editForm.opcao_c || null,
        opcao_d: editForm.opcao_d || null,
        resposta_correta: editForm.resposta_correta.toUpperCase(),
        explicacao: editForm.explicacao || null,
      } as any).eq("id", editQuestion.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-palavra"] });
      setEditQuestion(null);
      toast({ title: "Frase atualizada!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const openEdit = (q: any) => {
    setEditQuestion(q);
    setEditForm({
      enunciado: q.enunciado,
      opcao_a: q.opcao_a,
      opcao_b: q.opcao_b,
      opcao_c: q.opcao_c || "",
      opcao_d: q.opcao_d || "",
      resposta_correta: q.resposta_correta,
      explicacao: q.explicacao || "",
    });
  };

  const toggleSelect = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (questions.every((q: any) => selected.has(q.id))) {
      setSelected(prev => {
        const next = new Set(prev);
        questions.forEach((q: any) => next.delete(q.id));
        return next;
      });
    } else {
      setSelected(prev => {
        const next = new Set(prev);
        questions.forEach((q: any) => next.add(q.id));
        return next;
      });
    }
  };

  const parseRows = (rawRows: string[][]): { rows: CsvRow[]; errors: string[] } => {
    const rows: CsvRow[] = [];
    const errors: string[] = [];
    for (let i = 0; i < rawRows.length; i++) {
      const cols = rawRows[i];
      if (cols.length < 6) { errors.push(`Linha ${i + 2}: colunas insuficientes (${cols.length}/6)`); continue; }
      const row: CsvRow = {
        enunciado: (cols[0] || "").trim(),
        opcao_a: (cols[1] || "").trim(),
        opcao_b: (cols[2] || "").trim(),
        opcao_c: (cols[3] || "").trim(),
        opcao_d: (cols[4] || "").trim(),
        resposta_correta: (cols[5] || "").trim(),
        explicacao: (cols[6] || "").trim(),
      };
      if (!row.enunciado) errors.push(`Linha ${i + 2}: Frase (enunciado) vazia.`);
      if (!row.resposta_correta) errors.push(`Linha ${i + 2}: Sem resposta correta.`);
      rows.push(row);
    }
    return { rows, errors };
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isXlsx = file.name.toLowerCase().endsWith(".xlsx") || file.name.toLowerCase().endsWith(".xls");

    if (isXlsx) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const allRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
        if (allRows.length < 2) { setCsvErrors(["Arquivo vazio ou sem dados."]); return; }
        const dataRows = allRows.slice(1).filter((r: any[]) => r.some((c: any) => String(c).trim()));
        const stringRows = dataRows.map((r: any[]) => r.map((c: any) => String(c)));
        const { rows, errors } = parseRows(stringRows);
        setCsvData(rows);
        setCsvErrors(errors);
        setShowCsvPreview(true);
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        const parsed = Papa.parse<string[]>(text, {
          skipEmptyLines: true,
          delimiter: "", // "" = detecta automaticamente "," ou ";"
        });
        const allRows = parsed.data;
        if (allRows.length < 2) { setCsvErrors(["Arquivo vazio ou sem dados."]); return; }
        const stringRows = allRows.slice(1).map((row) => row.map((c) => String(c ?? "").trim()));
        const { rows, errors } = parseRows(stringRows);
        setCsvData(rows);
        setCsvErrors(errors);
        setShowCsvPreview(true);
      };
      reader.readAsText(file);
    }
    e.target.value = "";
  };

  const importCsv = useMutation({
    mutationFn: async () => {
      const inserts = csvData.map((row) => ({
        enunciado: row.enunciado,
        opcao_a: row.opcao_a,
        opcao_b: row.opcao_b,
        opcao_c: row.opcao_c || null,
        opcao_d: row.opcao_d || null,
        resposta_correta: row.resposta_correta.toUpperCase(),
        explicacao: row.explicacao || null,
      })).filter((r) => r.enunciado && r.resposta_correta);
      if (inserts.length === 0) throw new Error("Nenhuma frase válida para importar.");
      const { error } = await supabase.from("quiz_palavra").insert(inserts as any);
      if (error) throw error;
      return inserts.length;
    },
    onSuccess: (count) => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-palavra"] });
      setCsvData([]); setCsvErrors([]); setShowCsvPreview(false);
      toast({ title: `${count} frases importadas com sucesso!` });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const allPageSelected = questions.length > 0 && questions.every((q: any) => selected.has(q.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-display font-bold text-foreground">Frases para Completar</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {selected.size > 0 && (
            <button
              onClick={() => { if (confirm(`Apagar ${selected.size} frase(s) selecionada(s)?`)) bulkDel.mutate(Array.from(selected)); }}
              disabled={bulkDel.isPending}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm font-medium hover:bg-destructive/90 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Apagar {selected.size} selecionada(s)
            </button>
          )}
          <button
            onClick={() => { if (confirm("Tem certeza que deseja apagar TODAS as frases?")) deleteAll.mutate(); }}
            disabled={deleteAll.isPending || totalQuestions === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-destructive text-destructive text-sm font-medium hover:bg-destructive/10 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" /> Apagar todas
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
          >
            <Upload className="w-4 h-4" /> Importar CSV / XLSX
          </button>
          <input ref={fileRef} type="file" accept=".csv,.txt,.xlsx,.xls" className="hidden" onChange={handleFileUpload} />
        </div>
      </div>

      {showCsvPreview && (
        <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-foreground">Pré-visualização ({csvData.length} frases)</h3>
          </div>
          {csvErrors.length > 0 && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 space-y-1">
              <p className="text-sm font-medium text-destructive flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {csvErrors.length} erro(s):</p>
              <ul className="text-xs text-destructive space-y-0.5 max-h-32 overflow-y-auto">
                {csvErrors.map((err, i) => <li key={i}>• {err}</li>)}
              </ul>
            </div>
          )}
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-xs">
              <thead><tr className="border-b text-muted-foreground">
                <th className="px-2 py-1 text-left">Frase</th><th className="px-2 py-1 text-center">Correta</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {csvData.slice(0, 20).map((row, i) => (
                  <tr key={i}><td className="px-2 py-1 max-w-[400px] truncate">{row.enunciado}</td><td className="px-2 py-1 text-center font-mono">{row.resposta_correta}</td></tr>
                ))}
              </tbody>
            </table>
            {csvData.length > 20 && <p className="text-xs text-muted-foreground p-2">...e mais {csvData.length - 20}</p>}
          </div>
          <div className="flex gap-3">
            <button onClick={() => { setShowCsvPreview(false); setCsvData([]); setCsvErrors([]); }} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancelar</button>
            <button
              onClick={() => importCsv.mutate()}
              disabled={importCsv.isPending || csvErrors.length > 0}
              className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-[0.97] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle className="w-4 h-4" /> {importCsv.isPending ? "Importando..." : "Confirmar importação"}
            </button>
          </div>
        </div>
      )}

      <details className="bg-card border border-border rounded-2xl">
        <summary className="px-6 py-4 cursor-pointer text-sm font-medium text-foreground flex items-center gap-2">
          <Plus className="w-4 h-4" /> Adicionar frase manualmente
        </summary>
        <form onSubmit={(e) => { e.preventDefault(); addOne.mutate(); }} className="px-6 pb-6 space-y-4">
          <textarea placeholder="Frase com lacuna (use _______ para o espaço) *" value={f.enunciado} onChange={(e) => setF(p => ({ ...p, enunciado: e.target.value }))} required className="input-field w-full min-h-[60px]" />
          <div className="grid sm:grid-cols-2 gap-4">
            <input placeholder="Opção A *" value={f.opcao_a} onChange={(e) => setF(p => ({ ...p, opcao_a: e.target.value }))} required className="input-field" />
            <input placeholder="Opção B *" value={f.opcao_b} onChange={(e) => setF(p => ({ ...p, opcao_b: e.target.value }))} required className="input-field" />
            <input placeholder="Opção C" value={f.opcao_c} onChange={(e) => setF(p => ({ ...p, opcao_c: e.target.value }))} className="input-field" />
            <input placeholder="Opção D" value={f.opcao_d} onChange={(e) => setF(p => ({ ...p, opcao_d: e.target.value }))} className="input-field" />
          </div>
          <input placeholder="Resposta correta (ex: A) *" value={f.resposta_correta} onChange={(e) => setF(p => ({ ...p, resposta_correta: e.target.value }))} required className="input-field" />
          <textarea placeholder="Explicação (opcional)" value={f.explicacao} onChange={(e) => setF(p => ({ ...p, explicacao: e.target.value }))} className="input-field w-full min-h-[40px]" />
          <button type="submit" disabled={addOne.isPending} className="px-6 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all">
            {addOne.isPending ? "Salvando..." : "Adicionar"}
          </button>
        </form>
      </details>

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">
            {totalQuestions > 0 ? `Exibindo ${pageStart}–${pageEnd} de ${totalQuestions} frases` : "Nenhuma frase cadastrada"}
          </h3>
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={allPageSelected} onChange={toggleSelectAll} className="rounded border-border" />
            Selecionar página
          </label>
        </div>
        <ul className="divide-y divide-border">
          {questions.map((q: any) => (
            <li key={q.id} className={`px-4 py-3 flex items-start gap-3 transition-colors ${selected.has(q.id) ? "bg-primary/5" : ""}`}>
              <input
                type="checkbox"
                checked={selected.has(q.id)}
                onChange={() => toggleSelect(q.id)}
                className="mt-1 rounded border-border shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground">{q.enunciado}</p>
                <p className="text-xs text-muted-foreground mt-1">Correta: {q.resposta_correta}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => openEdit(q)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={() => del.mutate(q.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        {totalPages > 1 && (
          <div className="px-6 py-3 border-t border-border flex items-center justify-between">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-muted disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> Anterior
            </button>
            <span className="text-sm text-muted-foreground">Página {currentPage} de {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-muted disabled:opacity-40 transition-colors"
            >
              Próxima <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <Dialog open={!!editQuestion} onOpenChange={(open) => { if (!open) setEditQuestion(null); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar frase</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); updateQuestion.mutate(); }} className="space-y-4">
            <textarea placeholder="Frase com lacuna *" value={editForm.enunciado} onChange={(e) => setEditForm(p => ({ ...p, enunciado: e.target.value }))} required className="input-field w-full min-h-[60px]" />
            <div className="grid sm:grid-cols-2 gap-4">
              <input placeholder="Opção A *" value={editForm.opcao_a} onChange={(e) => setEditForm(p => ({ ...p, opcao_a: e.target.value }))} required className="input-field" />
              <input placeholder="Opção B *" value={editForm.opcao_b} onChange={(e) => setEditForm(p => ({ ...p, opcao_b: e.target.value }))} required className="input-field" />
              <input placeholder="Opção C" value={editForm.opcao_c} onChange={(e) => setEditForm(p => ({ ...p, opcao_c: e.target.value }))} className="input-field" />
              <input placeholder="Opção D" value={editForm.opcao_d} onChange={(e) => setEditForm(p => ({ ...p, opcao_d: e.target.value }))} className="input-field" />
            </div>
            <input placeholder="Resposta correta *" value={editForm.resposta_correta} onChange={(e) => setEditForm(p => ({ ...p, resposta_correta: e.target.value }))} required className="input-field" />
            <textarea placeholder="Explicação (opcional)" value={editForm.explicacao} onChange={(e) => setEditForm(p => ({ ...p, explicacao: e.target.value }))} className="input-field w-full min-h-[40px]" />
            <div className="flex gap-3">
              <button type="button" onClick={() => setEditQuestion(null)} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancelar</button>
              <button type="submit" disabled={updateQuestion.isPending} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-all">
                {updateQuestion.isPending ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminQuizPalavra;