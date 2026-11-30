/// <reference path="../deno-shim.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

async function fetchBCBSeries(serieId: number, startDate: string, endDate: string): Promise<{ date: string; value: number }[]> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serieId}/dados?formato=json&dataInicial=${startDate}&dataFinal=${endDate}`;
  const res = await fetch(url);
  if (!res.ok) return [];supabase functions deploy mercadopago-webhook --no-verify-jwt
  const data = await res.json();
  return data.map((d: any) => ({
    date: d.data, // dd/MM/yyyy
    value: parseFloat(d.valor),
  }));
}

function parseDate(ddmmyyyy: string) {
  const [d, m, y] = ddmmyyyy.split("/");
  return { day: parseInt(d), month: parseInt(m), year: parseInt(y) };
}

function formatYearMonth(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

// Get last value of each month from a daily/monthly series
function aggregateMonthly(entries: { date: string; value: number }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) {
    const { month, year } = parseDate(e.date);
    const ym = formatYearMonth(year, month);
    map.set(ym, e.value); // last value wins (data is chronological)
  }
  return map;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Calculate date range: 5 years back
    const now = new Date();
    const fiveYearsAgo = new Date(now.getFullYear() - 5, now.getMonth(), 1);
    const startDate = `01/${String(fiveYearsAgo.getMonth() + 1).padStart(2, "0")}/${fiveYearsAgo.getFullYear()}`;
    const endDate = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;

    // Fetch all 3 series in parallel
    // Selic Meta: 432, CDI: 4391, IPCA: 433
    const [selicData, cdiData, ipcaData] = await Promise.all([
      fetchBCBSeries(432, startDate, endDate),
      fetchBCBSeries(4391, startDate, endDate),
      fetchBCBSeries(433, startDate, endDate),
    ]);

    const selicMap = aggregateMonthly(selicData);
    const cdiMap = aggregateMonthly(cdiData);
    const ipcaMap = aggregateMonthly(ipcaData);

    // Collect all year_months
    const allYMs = new Set<string>();
    for (const ym of selicMap.keys()) allYMs.add(ym);
    for (const ym of cdiMap.keys()) allYMs.add(ym);
    for (const ym of ipcaMap.keys()) allYMs.add(ym);

    const rows = Array.from(allYMs)
      .sort()
      .map((ym) => ({
        year_month: ym,
        selic: selicMap.get(ym) ?? null,
        cdi: cdiMap.get(ym) ?? null,
        ipca: ipcaMap.get(ym) ?? null,
        updated_at: new Date().toISOString(),
      }));

    // Upsert all rows
    let inserted = 0;
    for (const row of rows) {
      const { error } = await supabase
        .from("monthly_rates")
        .upsert(row, { onConflict: "year_month" });
      if (!error) inserted++;
    }

    return new Response(
      JSON.stringify({ success: true, total: rows.length, upserted: inserted }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro inesperado";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
