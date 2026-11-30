import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabaseClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user: caller }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !caller) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { dependent_id } = await req.json();
    if (!dependent_id) {
      return new Response(JSON.stringify({ error: "dependent_id é obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Verify the caller is the responsible for this dependent
    const { data: dependent } = await adminClient
      .from("dependents")
      .select("*")
      .eq("id", dependent_id)
      .eq("responsible_user_id", caller.id)
      .single();

    if (!dependent) {
      return new Response(JSON.stringify({ error: "Dependente não encontrado ou acesso negado." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const depUserId = dependent.user_id;
    if (!depUserId) {
      return new Response(JSON.stringify({
        transactions: [],
        fixedIncome: [],
        stocks: [],
        options: [],
        quizAnswers: [],
        quizCategories: [],
        totalPoints: 0,
        categories: [],
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch all dependent data in parallel
    const [
      transactionsRes,
      fixedIncomeRes,
      stocksRes,
      optionsRes,
      quizAnswersRes,
      quizCategoriesRes,
      categoriesRes,
    ] = await Promise.all([
      adminClient.from("transactions").select("*, categories(name, icon)").eq("user_id", depUserId).order("transaction_date", { ascending: false }).limit(100),
      adminClient.from("fixed_income_investments").select("*").eq("user_id", depUserId).order("start_date", { ascending: false }),
      adminClient.from("stock_investments").select("*, stock_exits(*)").eq("user_id", depUserId).order("start_date", { ascending: false }),
      adminClient.from("options_investments").select("*").eq("user_id", depUserId).order("entry_date", { ascending: false }),
      adminClient.from("quiz_user_answers").select("*, quiz_questions(category_id, quiz_categories(name))").eq("user_id", depUserId),
      adminClient.from("quiz_categories").select("*"),
      adminClient.from("categories").select("*"),
    ]);

    const quizAnswers = quizAnswersRes.data || [];
    const totalPoints = quizAnswers.reduce((s: number, a: any) => s + (a.points_earned || 0), 0);

    return new Response(JSON.stringify({
      transactions: transactionsRes.data || [],
      fixedIncome: fixedIncomeRes.data || [],
      stocks: stocksRes.data || [],
      options: optionsRes.data || [],
      quizAnswers,
      quizCategories: quizCategoriesRes.data || [],
      totalPoints,
      categories: categoriesRes.data || [],
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erro inesperado";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
