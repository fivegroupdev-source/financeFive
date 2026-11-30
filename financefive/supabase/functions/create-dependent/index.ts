/// <reference path="../deno-shim.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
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

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { full_name, date_of_birth, email, password } = await req.json();

    if (!full_name || !date_of_birth || !email || !password) {
      return new Response(JSON.stringify({ error: "Todos os campos são obrigatórios." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (password.length < 6) {
      return new Response(JSON.stringify({ error: "A senha deve ter no mínimo 6 caracteres." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const birth = new Date(date_of_birth);
    const age = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
    if (age < 10 || age >= 18) {
      return new Response(JSON.stringify({ error: "O dependente deve ter entre 10 e 17 anos." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: callerProfile } = await adminClient
      .from("profiles")
      .select("plan")
      .eq("user_id", caller.id)
      .single();

    if (!callerProfile || callerProfile.plan !== "familia") {
      return new Response(JSON.stringify({ error: "Apenas usuários do plano Família podem cadastrar dependentes." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { count } = await adminClient
      .from("dependents")
      .select("id", { count: "exact", head: true })
      .eq("responsible_user_id", caller.id);

    if ((count || 0) >= 3) {
      return new Response(JSON.stringify({ error: "Limite de 3 dependentes atingido." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name,
        date_of_birth,
        plan: "familia",
      },
    });

    if (createError) {
      const msg = createError.message.includes("already been registered")
        ? "Este email já está cadastrado no sistema."
        : createError.message;
      return new Response(JSON.stringify({ error: msg }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Assign 'minor' role
    await adminClient
      .from("user_roles")
      .update({ role: "minor" })
      .eq("user_id", newUser.user!.id);

    // Create dependent record linked to the responsible WITH the auth user_id
    const { error: depError } = await adminClient.from("dependents").insert({
      responsible_user_id: caller.id,
      user_id: newUser.user!.id,
      full_name,
      date_of_birth,
      avatar_url: null,
    });

    if (depError) {
      await adminClient.auth.admin.deleteUser(newUser.user!.id);
      return new Response(JSON.stringify({ error: "Erro ao criar dependente: " + depError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, message: "Dependente cadastrado com sucesso!" }), {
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
