import { supabase } from "@/integrations/supabase/client";

export async function inserirQuizPalavra() {
  const { data, error } = await supabase
    .from("quiz_palavra")
    .insert([
      {
        enunciado:
          "O primeiro passo para organizar as contas é anotar todas as suas receitas e os seus _______ no papel (ou em um aplicativo).",
        opcao_a: "lucros",
        opcao_b: "gastos",
        opcao_c: "investimentos",
        opcao_d: "empréstimos",
        resposta_correta: "B",
        explicacao:
          "Anotar receitas e gastos é o primeiro passo do controle financeiro.",
      },
      {
        enunciado:
          "Guardar dinheiro todos os meses, mesmo que seja um valor pequeno, ajuda a construir o hábito da _______ financeira.",
        opcao_a: "especulação",
        opcao_b: "dependência",
        opcao_c: "reserva",
        opcao_d: "falência",
        resposta_correta: "C",
        explicacao:
          "Guardar dinheiro regularmente constrói o hábito da reserva financeira (reserva de emergência).",
      },
      {
        enunciado:
          "A _______ é o aumento geral dos preços que faz com que o nosso dinheiro compre menos coisas com o passar do tempo.",
        opcao_a: "inflação",
        opcao_b: "deflação",
        opcao_c: "cotação",
        opcao_d: "liquidez",
        resposta_correta: "A",
        explicacao:
          "Inflação é o aumento generalizado de preços, que reduz o poder de compra do dinheiro.",
      },
      {
        enunciado:
          "Pagar a fatura do cartão de crédito em atraso faz com que você caia no _______, que tem uma das taxas de juros mais altas do mercado.",
        opcao_a: "cheque especial",
        opcao_b: "parcelamento automático",
        opcao_c: "rotativo",
        opcao_d: "limite pré-aprovado",
        resposta_correta: "C",
        explicacao:
          "O crédito rotativo do cartão é acionado quando você paga só o mínimo (ou atrasa) a fatura, e tem juros altíssimos.",
      },
      {
        enunciado:
          "Diversificar significa não colocar todos os ovos na mesma _______, ou seja, espalhar seus investimentos em lugares diferentes para correr menos risco.",
        opcao_a: "cesta",
        opcao_b: "mesa",
        opcao_c: "gaveta",
        opcao_d: "carteira",
        resposta_correta: "A",
        explicacao:
          'A expressão vem de "não coloque todos os ovos na mesma cesta", clássica para explicar diversificação de investimentos.',
      },
    ])
    .select();

  if (error) {
    console.error("Erro ao inserir perguntas:", error);
    return { success: false, error };
  }

  console.log("Perguntas inseridas com sucesso:", data);
  return { success: true, data };
}
