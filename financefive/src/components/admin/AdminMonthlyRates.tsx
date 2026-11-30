import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { RefreshCw, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const AdminMonthlyRates = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [syncing, setSyncing] = useState(false);

  const { data: rates = [], isLoading } = useQuery({
    queryKey: ["monthly-rates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("monthly_rates")
        .select("*")
        .order("year_month", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const handleSync = async () => {
    setSyncing(true);
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await supabase.functions.invoke("sync-monthly-rates");
      if (res.error) throw res.error;
      toast({ title: `Sincronização concluída! ${res.data?.upserted || 0} registros atualizados.` });
      qc.invalidateQueries({ queryKey: ["monthly-rates"] });
    } catch (e: any) {
      toast({ title: e.message || "Erro ao sincronizar", variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };

  const fmtRate = (v: number | null) => (v !== null && v !== undefined ? `${Number(v).toFixed(2)}%` : "—");

  const formatYearMonth = (ym: string) => {
    const [y, m] = ym.split("-");
    const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    return `${months[parseInt(m) - 1]}/${y}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Taxas Mensais (Selic, CDI, IPCA)</h2>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Sincronizando..." : "Sincronizar BCB"}
        </button>
      </div>

      <p className="text-sm text-muted-foreground">
        Dados dos últimos 5 anos obtidos do Banco Central do Brasil. Clique em "Sincronizar BCB" para atualizar com os dados mais recentes.
      </p>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : rates.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground mb-4">Nenhum dado encontrado. Clique em "Sincronizar BCB" para importar os dados.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Mês/Ano</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Selic</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">CDI</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">IPCA</th>
                </tr>
              </thead>
              <tbody>
                {rates.map((r: any) => (
                  <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{formatYearMonth(r.year_month)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-foreground">{fmtRate(r.selic)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-foreground">{fmtRate(r.cdi)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-foreground">{fmtRate(r.ipca)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMonthlyRates;
