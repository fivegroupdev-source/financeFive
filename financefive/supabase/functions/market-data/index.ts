import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const results: Record<string, number | null> = {
      selic: null, cdi: null, ipca: null, poupanca: null,
      dolar: null, ouro: null, bitcoin: null, ibovespa: null,
    };

    // BCB - Selic, CDI, IPCA, Poupança
    const bcbSeries = [
      { key: "selic", code: "4390" },
      { key: "cdi", code: "4391" },
      { key: "ipca", code: "433" },
      { key: "poupanca", code: "196" },
    ];

    const bcbPromises = bcbSeries.map(async ({ key, code }) => {
      try {
        const res = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${code}/dados/ultimos/1?formato=json`);
        if (res.ok) {
          const data = await res.json();
          results[key] = data?.[0]?.valor ? parseFloat(data[0].valor.replace(",", ".")) : null;
        }
      } catch {}
    });

    // Dólar via BCB (PTAX)
    const dolarPromise = (async () => {
      try {
        const res = await fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/1?formato=json");
        if (res.ok) {
          const data = await res.json();
          results.dolar = data?.[0]?.valor ? parseFloat(data[0].valor.replace(",", ".")) : null;
        }
      } catch {}
    })();

    // Gold in USD via goldapi.io public / BCB serie 4 (ouro BM&F)
    const goldPromise = (async () => {
      try {
        // Try CoinGecko for gold (pax-gold as proxy)
        const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=pax-gold&vs_currencies=usd", {
          headers: { "Accept": "application/json" }
        });
        if (res.ok) {
          const data = await res.json();
          results.ouro = data?.["pax-gold"]?.usd ?? null;
        }
      } catch {}
      if (results.ouro == null) {
        try {
          // Fallback: BCB gold price (BRL per gram) - serie 4
          const res2 = await fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.4/dados/ultimos/1?formato=json");
          if (res2.ok) {
            const data2 = await res2.json();
            const goldBrl = data2?.[0]?.valor ? parseFloat(data2[0].valor.replace(",", ".")) : null;
            if (goldBrl && results.dolar) {
              // Convert BRL/gram to USD/troy oz (1 troy oz = 31.1035g)
              results.ouro = Math.round((goldBrl * 31.1035) / results.dolar * 100) / 100;
            }
          }
        } catch {}
      }
    })();

    // Bitcoin in USD via CoinGecko (with user-agent)
    const btcPromise = (async () => {
      try {
        const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd", {
          headers: { "Accept": "application/json", "User-Agent": "Mozilla/5.0" }
        });
        if (res.ok) {
          const data = await res.json();
          results.bitcoin = data?.bitcoin?.usd ?? null;
        }
      } catch {}
      if (results.bitcoin == null) {
        try {
          // Fallback: Blockchain.info
          const res2 = await fetch("https://blockchain.info/ticker");
          if (res2.ok) {
            const data2 = await res2.json();
            results.bitcoin = data2?.USD?.last ?? null;
          }
        } catch {}
      }
    })();

    // Ibovespa via Yahoo Finance
    const iboPromise = (async () => {
      try {
        const res = await fetch(
          "https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?interval=1d&range=1d",
          { headers: { "User-Agent": "Mozilla/5.0" } }
        );
        if (res.ok) {
          const data = await res.json();
          results.ibovespa = data?.chart?.result?.[0]?.meta?.regularMarketPrice ?? null;
        }
      } catch {}
    })();

    await Promise.allSettled([...bcbPromises, dolarPromise, goldPromise, btcPromise, iboPromise]);

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Market data error:", error);
    return new Response(JSON.stringify({ error: "Failed to fetch market data" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
