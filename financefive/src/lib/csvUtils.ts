import { supabase } from "@/integrations/supabase/client";

// Exportar dados de uma tabela para CSV
export async function exportTableToCSV(tableName: string, fileName?: string) {
  try {
    const { data, error } = await supabase.from(tableName as any).select("*");
    
    if (error) throw error;
    if (!data || data.length === 0) {
      console.warn(`Nenhum dado encontrado na tabela ${tableName}`);
      return;
    }

    const csv = convertToCSV(data);
    downloadCSV(csv, fileName || `${tableName}_${new Date().toISOString().slice(0, 10)}.csv`);
  } catch (error) {
    console.error(`Erro ao exportar tabela ${tableName}:`, error);
    throw error;
  }
}

// Converter dados para CSV
function convertToCSV(data: any[]): string {
  if (data.length === 0) return "";

  const headers = Object.keys(data[0]);
  const rows = data.map((row) =>
    headers.map((header) => {
      const value = row[header];
      if (value === null || value === undefined) return "";
      if (typeof value === "string" && (value.includes(",") || value.includes('"') || value.includes("\n"))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    }).join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

// Download CSV
function downloadCSV(csv: string, fileName: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", fileName);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Importar CSV e inserir dados na tabela
export async function importCSVToTable(file: File, tableName: string) {
  try {
    const csv = await file.text();
    const data = parseCSV(csv);

    if (data.length === 0) {
      throw new Error("Arquivo CSV vazio");
    }

    const { error } = await supabase.from(tableName as any).insert(data);
    if (error) throw error;

    return { success: true, rowsInserted: data.length };
  } catch (error) {
    console.error(`Erro ao importar CSV para tabela ${tableName}:`, error);
    throw error;
  }
}

// Parse CSV para objetos
function parseCSV(csv: string): any[] {
  const lines = csv.trim().split("\n");
  if (lines.length < 1) return [];

  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const rows: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    const obj: any = {};
    const currentLine = parseCSVLine(lines[i]);

    headers.forEach((header, index) => {
      obj[header] = currentLine[index] || null;
    });

    rows.push(obj);
  }

  return rows;
}

// Parse linha CSV (respeitando aspas)
function parseCSVLine(line: string): string[] {
  const result = [];
  let current = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (insideQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      result.push(current.trim().replace(/^"|"$/g, ""));
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim().replace(/^"|"$/g, ""));
  return result;
}

// Exportar múltiplas tabelas
export async function exportMultipleTablesToCSV(tableNames: string[]) {
  for (const tableName of tableNames) {
    await exportTableToCSV(tableName);
  }
}

// Salvar CSV no Supabase Storage
export async function saveCSVToStorage(csv: string, fileName: string, bucketName: string = "csv-backups") {
  try {
    const file = new File([csv], fileName, { type: "text/csv;charset=utf-8" });
    const path = `${new Date().toISOString().slice(0, 10)}/${fileName}`;

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(path, file, { upsert: false });

    if (error) throw error;

    return { success: true, path: data.path };
  } catch (error) {
    console.error("Erro ao salvar CSV no Storage:", error);
    throw error;
  }
}

// Exportar tabela e salvar no Storage
export async function exportAndSaveToStorage(
  tableName: string,
  bucketName: string = "csv-backups"
) {
  try {
    const { data, error } = await supabase.from(tableName as any).select("*");

    if (error) throw error;
    if (!data || data.length === 0) {
      console.warn(`Nenhum dado encontrado na tabela ${tableName}`);
      return;
    }

    const csv = convertToCSV(data);
    const fileName = `${tableName}_${new Date().toISOString().slice(0, 10)}.csv`;

    const result = await saveCSVToStorage(csv, fileName, bucketName);
    return { success: true, rows: data.length, storagePath: result.path };
  } catch (error) {
    console.error(`Erro ao exportar e salvar ${tableName}:`, error);
    throw error;
  }
}

// Listar CSVs no Storage
export async function listCSVsInStorage(bucketName: string = "csv-backups") {
  try {
    const { data, error } = await supabase.storage.from(bucketName).list();

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error("Erro ao listar CSVs no Storage:", error);
    throw error;
  }
}

// Download CSV do Storage
export async function downloadCSVFromStorage(
  filePath: string,
  bucketName: string = "csv-backups"
) {
  try {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .download(filePath);

    if (error) throw error;

    const csv = await data.text();
    downloadCSV(csv, filePath.split("/").pop() || "data.csv");

    return { success: true };
  } catch (error) {
    console.error("Erro ao baixar CSV do Storage:", error);
    throw error;
  }
}

// Deletar CSV do Storage
export async function deleteCSVFromStorage(
  filePath: string,
  bucketName: string = "csv-backups"
) {
  try {
    const { error } = await supabase.storage
      .from(bucketName)
      .remove([filePath]);

    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Erro ao deletar CSV do Storage:", error);
    throw error;
  }
}
