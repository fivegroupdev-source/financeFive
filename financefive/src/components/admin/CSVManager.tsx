import { useState } from "react";
import { Download, Upload, Cloud, Trash2 } from "lucide-react";
import { exportTableToCSV, importCSVToTable, exportAndSaveToStorage, listCSVsInStorage, downloadCSVFromStorage, deleteCSVFromStorage } from "@/lib/csvUtils";
import { useToast } from "@/hooks/use-toast";


interface CSVManagerProps {
  tables?: string[];
}

const AVAILABLE_TABLES = [
  // Quiz
  "profiles",
  "quiz_questions",
  "quiz_categories",
  "quiz_user_answers",
  
  // Avatars & Shop
  "user_avatars",
  "avatars",
  "shop_items",
  "user_items",
  
  // Users
  "user_roles",
  "dependents",
  
  // Financial & Investments
  "financial_goals",
  "categories",
  "payment_modes",
  "transactions",
  "coupons",
  "plans",
  
  // Stock Investments
  "stock_assets",
  "stock_investments",
  "stock_exits",
  
  // Fixed Income
  "fixed_income_assets",
  "fixed_income_investments",
  
  // Options & Crypto
  "option_strategies",
  "options_investments",
  "primary_assets",
  
  // Market Data
  "monthly_rates",
];

export default function CSVManager({ tables = AVAILABLE_TABLES }: CSVManagerProps) {
  const [selectedTable, setSelectedTable] = useState(tables[0] || "");
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [storageFiles, setStorageFiles] = useState<any[]>([]);
  const [showStorage, setShowStorage] = useState(false);
  const [isLoadingStorage, setIsLoadingStorage] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    if (!selectedTable) {
      toast({ title: "Selecione uma tabela", variant: "destructive" });
      return;
    }

    setIsExporting(true);
    try {
      await exportTableToCSV(selectedTable);
      toast({ title: `✓ Tabela ${selectedTable} exportada com sucesso!` });
    } catch (error) {
      toast({ title: "Erro ao exportar", description: String(error), variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportToStorage = async () => {
    if (!selectedTable) {
      toast({ title: "Selecione uma tabela", variant: "destructive" });
      return;
    }

    setIsExporting(true);
    try {
      const result = await exportAndSaveToStorage(selectedTable);
      toast({ title: `✓ ${result?.rows} linhas salvas no Storage!` });
      loadStorageFiles();
    } catch (error) {
      toast({ title: "Erro ao salvar no Storage", description: String(error), variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const loadStorageFiles = async () => {
    setIsLoadingStorage(true);
    try {
      const files = await listCSVsInStorage();
      setStorageFiles(files);
    } catch (error) {
      toast({ title: "Erro ao carregar arquivos", description: String(error), variant: "destructive" });
    } finally {
      setIsLoadingStorage(false);
    }
  };

  const handleDownloadFromStorage = async (filePath: string) => {
    try {
      await downloadCSVFromStorage(filePath);
      toast({ title: "✓ Arquivo baixado com sucesso!" });
    } catch (error) {
      toast({ title: "Erro ao baixar", description: String(error), variant: "destructive" });
    }
  };

  const handleDeleteFromStorage = async (filePath: string) => {
    if (!confirm(`Tem certeza que deseja deletar ${filePath}?`)) return;

    try {
      await deleteCSVFromStorage(filePath);
      toast({ title: "✓ Arquivo deletado com sucesso!" });
      loadStorageFiles();
    } catch (error) {
      toast({ title: "Erro ao deletar", description: String(error), variant: "destructive" });
    }
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedTable) {
      toast({ title: "Selecione um arquivo e uma tabela", variant: "destructive" });
      return;
    }

    setIsImporting(true);
    try {
      const result = await importCSVToTable(file, selectedTable);
      toast({ title: `✓ ${result.rowsInserted} linhas importadas com sucesso!` });
    } catch (error) {
      toast({ title: "Erro ao importar", description: String(error), variant: "destructive" });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
      <h2 className="text-xl font-display font-bold text-foreground">Gerenciador CSV</h2>

      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground">Selecione a tabela:</label>
        <select
          value={selectedTable}
          onChange={(e) => setSelectedTable(e.target.value)}
          className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground"
        >
          <option value="">-- Selecione uma tabela --</option>
          {tables.map((table) => (
            <option key={table} value={table}>
              {table}
            </option>
          ))}
        </select>
      </div>

      <div className="flex gap-3">
        <button
          onClick={handleExport}
          disabled={!selectedTable || isExporting}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all"
        >
          <Download className="w-4 h-4" />
          {isExporting ? "Exportando..." : "Exportar para CSV"}
        </button>

        <button
          onClick={handleExportToStorage}
          disabled={!selectedTable || isExporting}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50 transition-all"
        >
          <Cloud className="w-4 h-4" />
          {isExporting ? "Salvando..." : "Salvar no Storage"}
        </button>

        <label className="flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold hover:bg-secondary/90 disabled:opacity-50 transition-all cursor-pointer">
          <Upload className="w-4 h-4" />
          {isImporting ? "Importando..." : "Importar CSV"}
          <input
            type="file"
            accept=".csv"
            onChange={handleImport}
            disabled={!selectedTable || isImporting}
            className="hidden"
          />
        </label>
      </div>

      <button
        onClick={() => {
          setShowStorage(!showStorage);
          if (!showStorage) loadStorageFiles();
        }}
        className="w-full mt-4 px-4 py-2 rounded-lg bg-muted text-foreground font-semibold hover:bg-muted/80 transition-all"
      >
        {showStorage ? "Ocultar Storage" : "Ver Arquivos no Storage"}
      </button>

      {showStorage && (
        <div className="mt-4 p-4 bg-muted rounded-lg space-y-3">
          <p className="text-sm font-semibold text-foreground">Arquivos no Supabase Storage:</p>
          {isLoadingStorage ? (
            <p className="text-xs text-muted-foreground">Carregando...</p>
          ) : storageFiles.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum arquivo encontrado</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {storageFiles.map((file) => (
                <div key={file.id} className="flex items-center justify-between bg-background p-2 rounded text-xs">
                  <span className="text-foreground truncate">{file.name}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDownloadFromStorage(file.name)}
                      className="p-1 hover:bg-primary/20 rounded transition-all"
                      title="Baixar"
                    >
                      <Download className="w-4 h-4 text-primary" />
                    </button>
                    <button
                      onClick={() => handleDeleteFromStorage(file.name)}
                      className="p-1 hover:bg-destructive/20 rounded transition-all"
                      title="Deletar"
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 p-4 bg-muted rounded-lg text-xs text-muted-foreground space-y-2">
        <p><strong>Funcionalidades:</strong></p>
        <ul className="list-disc list-inside space-y-1">
          <li>Exportar tabelas como CSV (download local)</li>
          <li>Salvar CSVs no Supabase Storage com backup automático</li>
          <li>Importar CSVs para tabelas do banco</li>
          <li>Gerenciar arquivos armazenados (download/delete)</li>
        </ul>
      </div>
    </div>
  );
}
