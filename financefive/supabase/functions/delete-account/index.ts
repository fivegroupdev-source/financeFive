/// <reference path="../deno-shim.d.ts" />

// Direito de exclusão (LGPD, Art. 18, V). Chamada pelo botão "Excluir minha
// conta" do Perfil. Passos, nessa ordem:
//   1. Confere quem está chamando (o próprio token do usuário, nunca um id
//      vindo do body -- ninguém apaga a conta de outra pessoa por aqui).
//   2. Tenta cancelar uma assinatura Asaas ativa, reaproveitando a mesma
//      Edge Function de cancelamento (evita duplicar a lógica de
//      sandbox/produção). Falha ao cancelar não bloqueia a exclusão --
//      o direito à exclusão não pode depender de uma API externa estar no
//      ar -- só fica registrado no log pra alguém conferir manualmente.
//   3. Apaga todos os dados pessoais (RPC security definer, só opera em
//      auth.uid()).
//   4. Remove a conta do sistema de autenticação (precisa da service role;
//      não dá pra fazer isso só com SQL).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método não permitido." }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Não autorizado." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Configuração incompleta." }, 500);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await authClient.auth
      .getUser();
    if (userError || !user) {
      return json({ error: "Não autorizado." }, 401);
    }

    // 2. Melhor esforço: cancelar assinatura Asaas ativa antes de apagar
    // os dados que ela referencia.
    try {
      await fetch(`${supabaseUrl}/functions/v1/cancel-asaas-subscription`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
          apikey: anonKey,
        },
      });
    } catch (cancelError) {
      console.warn(
        "Não foi possível cancelar a assinatura antes de excluir a conta (seguindo mesmo assim):",
        cancelError,
      );
    }

    // 3. Apaga os dados pessoais (roda como o próprio usuário -- auth.uid()
    // dentro da função vem do token, não de nada que o client manda aqui).
    const { error: deleteDataError } = await authClient.rpc(
      "delete_own_account_data",
    );
    if (deleteDataError) {
      console.error("Erro ao apagar dados da conta:", deleteDataError);
      return json({ error: "Erro ao apagar os dados da conta." }, 500);
    }

    // 4. Remove a conta do sistema de autenticação (precisa de service role).
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { error: deleteUserError } = await adminClient.auth.admin
      .deleteUser(user.id);
    if (deleteUserError) {
      console.error("Erro ao remover usuário da autenticação:", deleteUserError);
      return json(
        {
          error:
            "Os dados foram apagados, mas houve um erro ao remover o login. Entre em contato com o suporte.",
        },
        500,
      );
    }

    return json({ deleted: true });
  } catch (error) {
    console.error("Erro inesperado ao excluir conta:", error);
    return json({ error: "Erro inesperado ao excluir a conta." }, 500);
  }
});
