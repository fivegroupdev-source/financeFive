import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Upload, FileSpreadsheet, AlertCircle, CheckCircle, Pencil, ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import * as XLSX from "xlsx";
import Papa from "papaparse";

interface CsvRow {
  categoria: string;
  publico: string;
  pergunta: string;
  tipo: string;
  opcao_a: string;
  opcao_b: string;
  opcao_c: string;
  opcao_d: string;
  correta: string;
  explicacao: string;
}

const PAGE_SIZE = 20;

const AdminQuizQuestions = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [f, setF] = useState({
    category_id: "", audience: "adulto", question: "", answer_type: "single",
    option_a: "", option_b: "", option_c: "", option_d: "", correct_answers: "", explanation: "",
  });

  const [csvData, setCsvData] = useState<CsvRow[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [showCsvPreview, setShowCsvPreview] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);

  // Multi-select
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Edit dialog
  const [editQuestion, setEditQuestion] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    category_id: "", audience: "adulto", question: "", answer_type: "single",
    option_a: "", option_b: "", option_c: "", option_d: "", correct_answers: "", explanation: "",
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["admin-quiz-categories"],
    queryFn: async () => {
      const { data } = await supabase.from("quiz_categories").select("*").order("name");
      return data || [];
    },
  });

  const { data: allQuestions = [] } = useQuery({
    queryKey: ["admin-quiz-questions"],
    queryFn: async () => {
      const { data } = await supabase.from("quiz_questions").select("*, quiz_categories(name)").order("created_at", { ascending: false });
      return data || [];
    },
  });

  const totalQuestions = allQuestions.length;
  const totalPages = Math.max(1, Math.ceil(totalQuestions / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const questions = allQuestions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageStart = (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, totalQuestions);

  // Monta o objeto a ser salvo, tratando o caso especial do tipo "matching" (ligar palavras)
  function buildPayload(form: typeof f) {
    if (form.answer_type === "matching") {
      return {
        category_id: form.category_id,
        audience: form.audience,
        question: form.question, // termo da coluna esquerda
        answer_type: "matching",
        option_a: form.option_a, // termo da coluna direita (o par correto)
        option_b: "-", // só para satisfazer a coluna obrigatória; não é usado no quiz de ligar palavras
        option_c: null,
        option_d: null,
        correct_answers: form.option_a, // igual ao option_a, sem deixar maiúsculo
        explanation: form.explanation || null,
      };
    }
    return {
      category_id: form.category_id,
      audience: form.audience,
      question: form.question,
      answer_type: form.answer_type,
      option_a: form.option_a,
      option_b: form.option_b,
      option_c: form.option_c || null,
      option_d: form.option_d || null,
      correct_answers: form.correct_answers.toUpperCase(),
      explanation: form.explanation || null,
    };
  }

  const addOne = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("quiz_questions").insert(buildPayload(f) as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-questions"] });
      setF({ category_id: "", audience: "adulto", question: "", answer_type: "single", option_a: "", option_b: "", option_c: "", option_d: "", correct_answers: "", explanation: "" });
      toast({ title: "Pergunta adicionada!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("quiz_questions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-quiz-questions"] }); toast({ title: "Removido." }); },
  });

  const bulkDel = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from("quiz_questions").delete().in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-questions"] });
      setSelected(new Set());
      toast({ title: "Perguntas removidas!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteAll = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("quiz_questions").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-questions"] });
      setSelected(new Set());
      setPage(1);
      toast({ title: "Todas as perguntas foram removidas!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const updateQuestion = useMutation({
    mutationFn: async () => {
      if (!editQuestion) return;
      const { error } = await supabase.from("quiz_questions").update(buildPayload(editForm) as any).eq("id", editQuestion.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-questions"] });
      setEditQuestion(null);
      toast({ title: "Pergunta atualizada!" });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const openEdit = (q: any) => {
    setEditQuestion(q);
    setEditForm({
      category_id: q.category_id,
      audience: q.audience,
      question: q.question,
      answer_type: q.answer_type,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c || "",
      option_d: q.option_d || "",
      correct_answers: q.correct_answers,
      explanation: q.explanation || "",
    });
  };

  const toggleSelect = (id: string) => {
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

  // CSV import
  // Valida e normaliza as linhas do CSV antes da importação.
  // O objetivo é impedir que dados inconsistentes cheguem ao banco e, ao mesmo tempo,
  // manter uma regra específica para o tipo matching: nesse caso, a resposta correta não
  // vem da coluna "correta" do arquivo, e sim do próprio par de termos da coluna A.
  //
  // Em outras palavras, essa função atua como um boundary de entrada:
  // 1) garante estrutura correta do arquivo;
  // 2) valida categoria e pergunta obrigatória;
  // 3) aplica regra especial para matching;
  // 4) devolve tanto as linhas válidas quanto os erros para a UI mostrar preview.
  const parseRows = (rawRows: string[][]): { rows: CsvRow[]; errors: string[] } => {
    const rows: CsvRow[] = [];
    const errors: string[] = [];
    const catNames = categories.map((c: any) => c.name.toLowerCase());

    for (let i = 0; i < rawRows.length; i++) {
      const cols = rawRows[i];

      // O CSV esperado tem exatamente 10 colunas: categoria, público, pergunta, opções A-D,
      // tipo, correta e explicação. Se vier diferente, a linha é rejeitada antes de persistir.
      if (cols.length !== 10) {
        errors.push(`Linha ${i + 2}: número de colunas incorreto (${cols.length}/10) — confira se algum campo tem vírgula sem estar entre aspas`);
        continue;
      }

      const row: CsvRow = {
        categoria: (cols[0] || "").trim(),
        publico: (cols[1] || "").trim(),
        pergunta: (cols[2] || "").trim(),
        tipo: (cols[7] || "").trim(),
        opcao_a: (cols[3] || "").trim(),
        opcao_b: (cols[4] || "").trim(),
        opcao_c: (cols[5] || "").trim(),
        opcao_d: (cols[6] || "").trim(),
        correta: (cols[8] || "").trim(),
        explicacao: (cols[9] || "").trim(),
      };

      // Categoria precisa existir no catálogo do admin para evitar FK inválida ou item órfão.
      if (!catNames.includes(row.categoria.toLowerCase())) {
        errors.push(`Linha ${i + 2}: Categoria "${row.categoria}" não existe.`);
      }

      // A pergunta é a unidade mínima necessária para montar uma questão de quiz.
      if (!row.pergunta) {
        errors.push(`Linha ${i + 2}: Pergunta vazia.`);
      }

      // Regra especial para matching: nesse tipo, a informação da resposta certa vem do par
      // criado na própria pergunta, então o campo "correta" do CSV não é obrigatório.
      const isMatchingRow = row.tipo.toLowerCase().includes("matching") || row.tipo.toLowerCase().includes("ligar");

      if (!isMatchingRow && !row.correta) {
        errors.push(`Linha ${i + 2}: Sem resposta correta.`);
      }

      if (isMatchingRow && !row.opcao_a) {
        errors.push(`Linha ${i + 2}: Tipo "matching" precisa da Opção A preenchida (termo correspondente).`);
      }

      // A linha continua sendo montada e devolvida para preview mesmo com erros, para o admin
      // conseguir corrigir em lote sem perder contexto do lote importado.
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
      const inserts = csvData.map((row) => {
        const cat = categories.find((c: any) => c.name.toLowerCase() === row.categoria.toLowerCase());
        const tipoLower = row.tipo.toLowerCase();
        const isMatchingRow = tipoLower.includes("matching") || tipoLower.includes("ligar");
        const answer_type = isMatchingRow
          ? "matching"
          : (tipoLower.includes("múltipla") || tipoLower.includes("multi") ? "multiple" : "single");

        if (isMatchingRow) {
          return {
            category_id: cat?.id,
            audience: row.publico.toLowerCase().includes("menor") ? "menor" : "adulto",
            question: row.pergunta,
            answer_type: "matching",
            option_a: row.opcao_a,
            option_b: "-",
            option_c: null,
            option_d: null,
            correct_answers: row.opcao_a,
            explanation: row.explicacao || null,
          };
        }

        return {
          category_id: cat?.id,
          audience: row.publico.toLowerCase().includes("menor") ? "menor" : "adulto",
          question: row.pergunta,
          answer_type,
          option_a: row.opcao_a, option_b: row.opcao_b, option_c: row.opcao_c || null, option_d: row.opcao_d || null,
          correct_answers: row.correta.toUpperCase(), explanation: row.explicacao || null,
        };
      }).filter((r) => r.category_id);
      if (inserts.length === 0) throw new Error("Nenhuma pergunta válida para importar.");
      const { error } = await supabase.from("quiz_questions").insert(inserts as any);
      if (error) throw error;
      return inserts.length;
    },
    onSuccess: (count) => {
      qc.invalidateQueries({ queryKey: ["admin-quiz-questions"] });
      setCsvData([]); setCsvErrors([]); setShowCsvPreview(false);
      toast({ title: `${count} perguntas importadas com sucesso!` });
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const allPageSelected = questions.length > 0 && questions.every((q: any) => selected.has(q.id));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-display font-bold text-foreground">Perguntas do Quiz</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {selected.size > 0 && (
            <button
              onClick={() => { if (confirm(`Apagar ${selected.size} pergunta(s) selecionada(s)?`)) bulkDel.mutate(Array.from(selected)); }}
              disabled={bulkDel.isPending}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm font-medium hover:bg-destructive/90 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Apagar {selected.size} selecionada(s)
            </button>
          )}
          <button
            onClick={() => { if (confirm("Tem certeza que deseja apagar TODAS as perguntas?")) deleteAll.mutate(); }}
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

      {/* CSV Preview */}
      {showCsvPreview && (
        <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-foreground">Pré-visualização ({csvData.length} perguntas)</h3>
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
                <th className="px-2 py-1 text-left">Categoria</th><th className="px-2 py-1 text-left">Público</th><th className="px-2 py-1 text-left">Pergunta</th><th className="px-2 py-1">Correta</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {csvData.slice(0, 20).map((row, i) => (
                  <tr key={i}><td className="px-2 py-1">{row.categoria}</td><td className="px-2 py-1">{row.publico}</td><td className="px-2 py-1 max-w-[200px] truncate">{row.pergunta}</td><td className="px-2 py-1 text-center font-mono">{row.correta || row.opcao_a}</td></tr>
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

      {/* Manual add form */}
      <details className="bg-card border border-border rounded-2xl">
        <summary className="px-6 py-4 cursor-pointer text-sm font-medium text-foreground flex items-center gap-2">
          <Plus className="w-4 h-4" /> Adicionar pergunta manualmente
        </summary>
        <form onSubmit={(e) => { e.preventDefault(); addOne.mutate(); }} className="px-6 pb-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <select value={f.category_id} onChange={(e) => setF(p => ({ ...p, category_id: e.target.value }))} required className="input-field">
              <option value="">Categoria *</option>
              {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={f.audience} onChange={(e) => setF(p => ({ ...p, audience: e.target.value }))} className="input-field">
              <option value="adulto">Adulto</option>
              <option value="menor">Menor</option>
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <select value={f.answer_type} onChange={(e) => setF(p => ({ ...p, answer_type: e.target.value }))} className="input-field">
              <option value="single">Única correta</option>
              <option value="multiple">Múltiplas corretas</option>
              <option value="matching">Ligar palavras (matching)</option>
            </select>
          </div>

          {f.answer_type === "matching" ? (
            <>
              <textarea
                placeholder="Termo da coluna esquerda *"
                value={f.question}
                onChange={(e) => setF(p => ({ ...p, question: e.target.value }))}
                required
                className="input-field w-full min-h-[60px]"
              />
              <input
                placeholder="Termo correspondente (coluna direita) *"
                value={f.option_a}
                onChange={(e) => setF(p => ({ ...p, option_a: e.target.value }))}
                required
                className="input-field w-full"
              />
              <p className="text-xs text-muted-foreground">
                Este par vai aparecer no quiz de ligar palavras — a resposta correta é preenchida automaticamente com o termo da coluna direita.
              </p>
            </>
          ) : (
            <>
              <textarea placeholder="Pergunta *" value={f.question} onChange={(e) => setF(p => ({ ...p, question: e.target.value }))} required className="input-field w-full min-h-[60px]" />
              <div className="grid sm:grid-cols-2 gap-4">
                <input placeholder="Opção A *" value={f.option_a} onChange={(e) => setF(p => ({ ...p, option_a: e.target.value }))} required className="input-field" />
                <input placeholder="Opção B *" value={f.option_b} onChange={(e) => setF(p => ({ ...p, option_b: e.target.value }))} required className="input-field" />
                <input placeholder="Opção C" value={f.option_c} onChange={(e) => setF(p => ({ ...p, option_c: e.target.value }))} className="input-field" />
                <input placeholder="Opção D" value={f.option_d} onChange={(e) => setF(p => ({ ...p, option_d: e.target.value }))} className="input-field" />
              </div>
              <input placeholder="Correta(s) (ex: A ou A,C) *" value={f.correct_answers} onChange={(e) => setF(p => ({ ...p, correct_answers: e.target.value }))} required className="input-field w-full" />
            </>
          )}

          <textarea placeholder="Explicação (opcional)" value={f.explanation} onChange={(e) => setF(p => ({ ...p, explanation: e.target.value }))} className="input-field w-full min-h-[40px]" />
          <button type="submit" disabled={addOne.isPending} className="px-6 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 active:scale-95 transition-all">
            {addOne.isPending ? "Salvando..." : "Adicionar"}
          </button>
        </form>
      </details>

      {/* Questions list */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">
            {totalQuestions > 0 ? `Exibindo ${pageStart}–${pageEnd} de ${totalQuestions} perguntas` : "Nenhuma pergunta cadastrada"}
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
                <p className="text-sm text-foreground">{q.question}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {(q as any).quiz_categories?.name} · {q.audience} · {q.answer_type === "matching" ? `Par: ${q.option_a}` : `Correta: ${q.correct_answers}`}
                </p>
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

        {/* Pagination */}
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

      {/* Edit Dialog */}
      <Dialog open={!!editQuestion} onOpenChange={(open) => { if (!open) setEditQuestion(null); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar pergunta</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); updateQuestion.mutate(); }} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <select value={editForm.category_id} onChange={(e) => setEditForm(p => ({ ...p, category_id: e.target.value }))} required className="input-field">
                <option value="">Categoria *</option>
                {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={editForm.audience} onChange={(e) => setEditForm(p => ({ ...p, audience: e.target.value }))} className="input-field">
                <option value="adulto">Adulto</option>
                <option value="menor">Menor</option>
              </select>
            </div>

            <select value={editForm.answer_type} onChange={(e) => setEditForm(p => ({ ...p, answer_type: e.target.value }))} className="input-field">
              <option value="single">Única correta</option>
              <option value="multiple">Múltiplas corretas</option>
              <option value="matching">Ligar palavras (matching)</option>
            </select>

            {editForm.answer_type === "matching" ? (
              <>
                <textarea
                  placeholder="Termo da coluna esquerda *"
                  value={editForm.question}
                  onChange={(e) => setEditForm(p => ({ ...p, question: e.target.value }))}
                  required
                  className="input-field w-full min-h-[60px]"
                />
                <input
                  placeholder="Termo correspondente (coluna direita) *"
                  value={editForm.option_a}
                  onChange={(e) => setEditForm(p => ({ ...p, option_a: e.target.value }))}
                  required
                  className="input-field w-full"
                />
              </>
            ) : (
              <>
                <textarea placeholder="Pergunta *" value={editForm.question} onChange={(e) => setEditForm(p => ({ ...p, question: e.target.value }))} required className="input-field w-full min-h-[60px]" />
                <div className="grid sm:grid-cols-2 gap-4">
                  <input placeholder="Opção A *" value={editForm.option_a} onChange={(e) => setEditForm(p => ({ ...p, option_a: e.target.value }))} required className="input-field" />
                  <input placeholder="Opção B *" value={editForm.option_b} onChange={(e) => setEditForm(p => ({ ...p, option_b: e.target.value }))} required className="input-field" />
                  <input placeholder="Opção C" value={editForm.option_c} onChange={(e) => setEditForm(p => ({ ...p, option_c: e.target.value }))} className="input-field" />
                  <input placeholder="Opção D" value={editForm.option_d} onChange={(e) => setEditForm(p => ({ ...p, option_d: e.target.value }))} className="input-field" />
                </div>
                <input placeholder="Correta(s) *" value={editForm.correct_answers} onChange={(e) => setEditForm(p => ({ ...p, correct_answers: e.target.value }))} required className="input-field w-full" />
              </>
            )}

            <textarea placeholder="Explicação (opcional)" value={editForm.explanation} onChange={(e) => setEditForm(p => ({ ...p, explanation: e.target.value }))} className="input-field w-full min-h-[40px]" />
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

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (ch === "," && !inQuotes) { result.push(current.trim()); current = ""; continue; }
    current += ch;
  }
  result.push(current.trim());
  return result;
}

export default AdminQuizQuestions;
