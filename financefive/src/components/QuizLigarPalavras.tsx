import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";

// ID da categoria "Quiz Ligar Palavras" que você já criou no Supabase
type Pair = {
  id: string;
  question: string; // termo da coluna esquerda
  option_a: string; // termo correspondente da coluna direita
};

type ColumnItem = {
  pairId: string;
  text: string;
};

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

interface QuizLigarPalavrasProps {
  categoryId: string; // tema da atividade atual, vindo do GameTab
  lives: number; // vidas atuais, controladas pelo GameTab
  onWrongAttempt?: () => void; // chamado a cada erro, para o GameTab descontar 1 vida
  onFinish?: (
    correctCount: number,
    wrongAttempts: number,
    allCompleted: boolean,
  ) => void; // allCompleted diferencia "terminou os pares" de "ficou sem vidas no meio"
}

export default function QuizLigarPalavras({
  categoryId,
  lives,
  onWrongAttempt,
  onFinish,
}: QuizLigarPalavrasProps) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [pairs, setPairs] = useState<Pair[]>([]);
  const [leftItems, setLeftItems] = useState<ColumnItem[]>([]);
  const [rightItems, setRightItems] = useState<ColumnItem[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Set<string>>(new Set());
  const [wrongPair, setWrongPair] = useState<{
    left: string;
    right: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [outOfLives, setOutOfLives] = useState(false);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hasRecorded, setHasRecorded] = useState(false); // garante que só grava uma vez, no final

  useEffect(() => {
    async function fetchPairs() {
      setLoading(true);
      const { data, error } = await supabase
        .from("quiz_questions")
        .select("id, question, option_a")
        .eq("category_id", categoryId)
        .eq("answer_type", "matching")
        .eq("is_active", true);

      if (error) {
        setError(
          "Não foi possível carregar o quiz. Tente novamente mais tarde.",
        );
        setLoading(false);
        return;
      }

      const allPairs = (data ?? []) as Pair[];
      // Uma questão de matching deve caber na mesma tela das demais questões da rodada.
      const fetchedPairs = shuffle(allPairs).slice(0, 4);
      setPairs(fetchedPairs);
      setLeftItems(
        shuffle(fetchedPairs.map((p) => ({ pairId: p.id, text: p.question }))),
      );
      setRightItems(
        shuffle(fetchedPairs.map((p) => ({ pairId: p.id, text: p.option_a }))),
      );
      setLoading(false);
    }

    if (categoryId) fetchPairs();
  }, [categoryId]);

  // Grava UMA ÚNICA linha representando a atividade inteira (conta como 1 lição, igual uma pergunta de múltipla escolha)
  async function recordActivityResult(
    correctCount: number,
    allCompleted: boolean,
  ) {
    if (!user || pairs.length === 0) return;

    // Usamos o id do primeiro par só para satisfazer a coluna question_id (obrigatória);
    // o que importa aqui é o resultado da atividade como um todo, não um par específico.
    const representativeId = pairs[0].id;

    const { error } = await supabase.from("quiz_user_answers").insert({
      user_id: user.id,
      question_id: representativeId,
      selected_answers: `${correctCount}/${pairs.length} pares corretos`,
      is_correct: allCompleted,
      points_earned: correctCount * 5,
    });

    if (!error) {
      qc.invalidateQueries({ queryKey: ["quiz-points"] });
      qc.invalidateQueries({ queryKey: ["quiz-answers"] });
    }
  }

  // Termina a atividade com sucesso quando todos os pares forem encontrados.
  // Não renderiza uma tela de encerramento: a rodada avança imediatamente seguindo o fluxo da atividade.
  useEffect(() => {
    if (
      pairs.length > 0 &&
      matchedPairs.size === pairs.length &&
      !hasRecorded
    ) {
      setHasRecorded(true);
      recordActivityResult(matchedPairs.size, true);
      onFinish?.(matchedPairs.size, wrongAttempts, true);
    }
  }, [matchedPairs, pairs, hasRecorded, onFinish, wrongAttempts]);

  // Encerra a atividade se as vidas acabarem no meio da rodada
  // Não grava nada em quiz_user_answers aqui — só conta como "lição do dia" quando ela completa todos os pares
  useEffect(() => {
    if (
      lives <= 0 &&
      !finished &&
      pairs.length > 0 &&
      matchedPairs.size < pairs.length &&
      !hasRecorded
    ) {
      setOutOfLives(true);
      setHasRecorded(true);
    }
  }, [lives, finished, pairs, matchedPairs, hasRecorded]);

  useEffect(() => {
    if (outOfLives && lives > 0) {
      setOutOfLives(false);
      setHasRecorded(false);
    }
  }, [lives, outOfLives]);

  function handleLeftClick(pairId: string) {
    if (matchedPairs.has(pairId) || wrongPair || outOfLives || finished) return;
    setSelectedLeft(pairId);
    if (selectedRight) {
      checkMatch(pairId, selectedRight);
    }
  }

  function handleRightClick(pairId: string) {
    if (matchedPairs.has(pairId) || wrongPair || outOfLives || finished) return;
    setSelectedRight(pairId);
    if (selectedLeft) {
      checkMatch(selectedLeft, pairId);
    }
  }

  function checkMatch(leftId: string, rightId: string) {
    if (leftId === rightId) {
      // Só atualiza o estado local aqui — a gravação no banco só acontece quando a atividade encerrar
      setMatchedPairs((prev) => new Set(prev).add(leftId));
      setSelectedLeft(null);
      setSelectedRight(null);
    } else {
      setWrongAttempts((prev) => prev + 1);
      setWrongPair({ left: leftId, right: rightId });
      onWrongAttempt?.(); // avisa o GameTab para descontar 1 vida

      setTimeout(() => {
        setSelectedLeft(null);
        setSelectedRight(null);
        setWrongPair(null);
      }, 700);
    }
  }

  function handleRestart() {
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedPairs(new Set());
    setWrongPair(null);
    setFinished(false);
    setOutOfLives(false);
    setWrongAttempts(0);
    setHasRecorded(false);
    setLeftItems(
      shuffle(pairs.map((p) => ({ pairId: p.id, text: p.question }))),
    );
    setRightItems(
      shuffle(pairs.map((p) => ({ pairId: p.id, text: p.option_a }))),
    );
  }

  const progressRatio = pairs.length > 0 ? matchedPairs.size / pairs.length : 0;
  const currentWormPhase: 0 | 1 | 2 =
    progressRatio >= 0.66 ? 2 : progressRatio >= 0.33 ? 1 : 0;

  if (loading) {
    return (
      <div className="quiz-wrapper">
        <p>Carregando quiz...</p>
        <style>{styles}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div className="quiz-wrapper">
        <p className="error">{error}</p>
        <style>{styles}</style>
      </div>
    );
  }

  if (outOfLives) {
    return (
      <div className="quiz-wrapper">
        <div className="result-card out-of-lives">
          <h2>Sem vidas! 💔</h2>
          <p>
            Você formou {matchedPairs.size} de {pairs.length} pares antes de
            ficar sem vidas.
          </p>
          <p className="result-detail">
            Aguarde a recarga de vidas para tentar novamente.
          </p>
          <div className="result-actions">
            {onFinish && (
              <button
                className="continue-btn"
                onClick={() =>
                  onFinish(matchedPairs.size, wrongAttempts, false)
                }
              >
                Continuar
              </button>
            )}
          </div>
        </div>
        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className="matching-activity bg-gradient-to-br from-[#F8FBFF] via-[#F4F9FF] to-[#EAF3FF] border border-[#123A5E] rounded-[20px] p-5 space-y-4 shadow-[0_8px_24px_rgba(18,58,94,0.12)]">
      <div className="matching-activity__topline">
        <span className="matching-activity__label">
          <span aria-hidden="true">🎮</span> Associação
        </span>
      </div>

      <p className="matching-activity__instruction">
        Ligue cada termo ao significado correspondente.
      </p>

      <div className="matching-activity__board">
        <section className="matching-activity__column" aria-label="Termos">
          <div className="matching-activity__column-heading">
            <span>1</span>
            <strong>Termos</strong>
          </div>
          {leftItems.map((item) => {
            const isMatched = matchedPairs.has(item.pairId);
            const isSelected = selectedLeft === item.pairId;
            const isWrong = wrongPair?.left === item.pairId;
            return (
              <button
                key={item.pairId}
                className={`matching-activity__item ${isMatched ? "is-matched" : ""} ${isSelected ? "is-selected" : ""} ${isWrong ? "is-wrong" : ""}`}
                onClick={() => handleLeftClick(item.pairId)}
                disabled={isMatched}
                aria-pressed={isSelected}
              >
                {item.text}
              </button>
            );
          })}
        </section>

        <div className="matching-activity__connector" aria-hidden="true">
          <ArrowRight size={20} />
        </div>

        <section
          className="matching-activity__column"
          aria-label="Significados"
        >
          <div className="matching-activity__column-heading">
            <span>2</span>
            <strong>Significados</strong>
          </div>
          {rightItems.map((item) => {
            const isMatched = matchedPairs.has(item.pairId);
            const isSelected = selectedRight === item.pairId;
            const isWrong = wrongPair?.right === item.pairId;
            return (
              <button
                key={item.pairId}
                className={`matching-activity__item ${isMatched ? "is-matched" : ""} ${isSelected ? "is-selected" : ""} ${isWrong ? "is-wrong" : ""}`}
                onClick={() => handleRightClick(item.pairId)}
                disabled={isMatched}
                aria-pressed={isSelected}
              >
                {item.text}
              </button>
            );
          })}
        </section>
      </div>

      <style>{styles}</style>
    </div>
  );
}
const styles = `
.matching-activity {
  color: #27324a;
}

.matching-activity__topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.matching-activity__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid #123a5e;
  border-radius: 999px;
  background: #eaf5ff;
  color: #123a5e;
  font-size: 0.68rem;
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.matching-activity__instruction {
  margin: -4px 0 0;
  color: #697386;
  font-size: 0.88rem;
}

.matching-activity__board {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 34px minmax(0, 1fr);
  gap: 8px;
  align-items: stretch;
}

.matching-activity__column {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.matching-activity__column-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 20px;
  padding: 0 2px 2px;
  color: #123a5e;
  font-size: 0.72rem;
}

.matching-activity__column-heading span {
  display: grid;
  width: 18px;
  height: 18px;
  place-items: center;
  border-radius: 50%;
  background: #dbeafe;
  font-size: 0.65rem;
  font-weight: 800;
}

.matching-activity__connector {
  display: grid;
  place-items: center;
  color: #a9b4cc;
}

.matching-activity__item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 46px;
  padding: 9px 11px;
  border: 1px solid #cbdcf0;
  border-radius: 12px;
  background: #fff;
  color: #27324a;
  cursor: pointer;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.35;
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}

.matching-activity__item:hover:not(:disabled) {
  border-color: #4f6bff;
  box-shadow: 0 4px 12px rgba(79, 107, 255, 0.12);
  transform: translateY(-1px);
}

.matching-activity__item:focus-visible {
  outline: 3px solid #93c5fd;
  outline-offset: 2px;
}

.matching-activity__item.is-selected {
  border-color: #2563eb;
  background: #e9eeff;
  color: #1d4ed8;
  box-shadow: inset 3px 0 0 #2563eb;
}

.matching-activity__item.is-matched {
  border-color: #fbbf24;
  background: #fff4cc;
  color: #8a6500;
  cursor: default;
}

.matching-activity__item.is-matched::after {
  content: "✓";
  margin-left: auto;
  padding-left: 10px;
  color: #8a6500;
  font-size: 1.1rem;
  font-weight: 800;
}

.matching-activity__item.is-wrong {
  border-color: #ef4444;
  background: #fef2f2;
  color: #b91c1c;
  animation: matching-shake 0.35s ease;
}

@keyframes matching-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  75% { transform: translateX(4px); }
}

.error {
  color: #ef4444;
  text-align: center;
}

.result-card {
  text-align: center;

  padding: 40px 28px;

  border-radius: 24px;

  background: #FFFFFF;

  border: 2px solid #FFC83D;

  box-shadow: 0 12px 30px rgba(51, 72, 199, 0.08);
}

.result-card h2 {
  margin-bottom: 8px;

  color: #3348C7;

  font-size: 1.6rem;
  font-weight: 800;
}

.result-card.out-of-lives {
  background: #fef2f2;
  border-color: #ef4444;
}

.result-card.out-of-lives h2 {
  color: #dc2626;
}

.result-detail {
  color: #697386;

  font-size: 0.9rem;

  margin-bottom: 20px;
}

.result-actions {
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
}

.restart-btn {
  padding: 10px 20px;
  border-radius: 8px;
  border: none;
  background: #4f7cff;
  color: white;
  font-size: 0.95rem;
  cursor: pointer;
}

.restart-btn:hover {
  background: #3d63d9;
}

.continue-btn {
  padding: 10px 20px;
  border-radius: 8px;
  border: 2px solid #22c55e;
  background: transparent;
  color: #16a34a;
  font-size: 0.95rem;
  cursor: pointer;
  font-weight: 600;
}

.continue-btn:hover {
  background: #22c55e;
  color: white;
}

@media (max-width: 700px) {
  .matching-activity {
    padding: 16px;
  }

  .matching-activity__board {
    grid-template-columns: minmax(0, 1fr) 18px minmax(0, 1fr);
    gap: 6px;
  }

  .matching-activity__column {
    padding: 8px;
    gap: 6px;
  }

  .matching-activity__connector svg {
    width: 16px;
  }

  .matching-activity__item {
    min-height: 52px;
    padding: 8px;
    font-size: 0.8rem;
  }
}
`;
