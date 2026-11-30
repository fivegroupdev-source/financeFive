/// <reference path="../deno-shim.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } }
    );

    const { question_id, selected_answer, source } = await req.json();
    if (!question_id || !selected_answer) {
      return new Response(JSON.stringify({ error: "Missing question_id or selected_answer" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // source decide em qual tabela buscar a resposta certa.
    // "quiz_palavra" = perguntas de preencher; qualquer outro valor (ou ausente,
    // por retrocompatibilidade) = quiz_questions (alternativas/matching).
    if (source === "quiz_palavra") {
      const { data, error } = await supabase
        .from("quiz_palavra")
        .select("resposta_correta")
        .eq("id", question_id)
        .single();

      if (error || !data) {
        return new Response(JSON.stringify({ error: "Question not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const isCorrect =
        data.resposta_correta.trim().toUpperCase() === String(selected_answer).trim().toUpperCase();

      return new Response(
        JSON.stringify({ is_correct: isCorrect, correct_answer: data.resposta_correta }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data, error } = await supabase
      .from("quiz_questions")
      .select("correct_answers, answer_type")
      .eq("id", question_id)
      .single();

    if (error || !data) {
      return new Response(JSON.stringify({ error: "Question not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const correctLetters = data.correct_answers.toUpperCase().split(",").map((s: string) => s.trim());
    const selectedLetters = selected_answer.toUpperCase().split(",").map((s: string) => s.trim());

    let isCorrect = false;
    if (data.answer_type === "multiple") {
      isCorrect =
        correctLetters.length === selectedLetters.length &&
        correctLetters.every((l: string) => selectedLetters.includes(l));
    } else {
      isCorrect = correctLetters.includes(selectedLetters[0]);
    }

    return new Response(JSON.stringify({ is_correct: isCorrect, correct_answer: data.correct_answers }), {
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