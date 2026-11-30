import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {Star, Play, CheckCircle, XCircle, Trophy, Sparkles, X, HelpCircle, Heart, Coins, Target, Lock, Flame, BookOpen,} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {PieChart,Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid,} from "recharts";
import confetti from "canvas-confetti";
import QuizHelpAnimation, {resolveAnimalForAvatar, type AnimationStyle,} from "./quiz/QuizHelpAnimation";
import QuizLigarPalavras from "@/components/QuizLigarPalavras";
import AvatarShop from "./AvatarShop";

interface GameTabProps {
  showValues: boolean;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  target: number;
  currentProgress: number;
  isUnlocked: boolean;
  rewardCoins: number;
  rewardXp: number;
}

const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: "time_test",
    title: "O Tempo Voa",
    description: "Permaneça 10 segundos nesta tela.",
    target: 1,
    currentProgress: 0,
    isUnlocked: false,
    rewardCoins: 50,
    rewardXp: 15,
  },
  {
    id: "primeira_resposta",
    title: "Primeiros Passos",
    description: "Responda a sua primeira pergunta no jogo",
    target: 1,
    currentProgress: 0,
    isUnlocked: false,
    rewardCoins: 50,
    rewardXp: 10,
  },
  {
    id: "correta_5",
    title: "Afiado",
    description: "Acerte 5 perguntas do quiz",
    target: 5,
    currentProgress: 0,
    isUnlocked: false,
    rewardCoins: 100,
    rewardXp: 50,
  },
];

function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

const MIN_QUESTIONS_PER_ROUND = 5;
const MAX_QUESTIONS_PER_ROUND = 8;
const PRACTICE_ROUND_SIZE = 8;
// Divisor mais baixo = mais espaços de reforço por tema na trilha
const QUESTIONS_PER_TRAIL_SPACE = 8;
const MAX_SPACES_PER_THEME = 4;

// Nomes chamativos pros espaços da trilha, com foco em reforço e temas
const SPACE_TITLES = [
  "🚀 Missão",
  "⚡ Desafio",
  "🎯 Foco",
  "💡 Reforço",
  "🏆 Superação",
  "🔥 Turbo",
  "✨ Estágio",
  "🌟 Bônus",
];
const PRACTICE_TITLE = "✨ Treino Livre";

const getTrailSpaceLabel = (
  themeName: string,
  spaceIndex: number,
  themeIndex: number,
  isPractice: boolean,
) => {
  if (isPractice) return PRACTICE_TITLE;

  const cleanThemeName = themeName?.trim() || "tema";
  const baseTitle =
    SPACE_TITLES[(themeIndex + spaceIndex) % SPACE_TITLES.length];
  return `${baseTitle} • ${cleanThemeName}`;
};

type SectionId = "trilha" | "estatisticas" | "conquistas" | "lojinha";

const GameTab = ({ showValues }: GameTabProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const MAX_LIVES = 5;
  // Fila da rodada atual (perguntas de alternativas/preencher/matching, embaralhadas)
  const [quizActive, setQuizActive] = useState(false);
  const LIFE_REGEN_MS = 15 * 60 * 1000;
  const [roundType, setRoundType] = useState<
    "alternativas" | "matching" | "preencha"
  >("alternativas");
  const [roundQuestions, setRoundQuestions] = useState<
    {
      kind: "alternativas" | "preencha" | "matching";
      data: any;
      categoryId?: string;
    }[]
  >([]);
  const [totalInActivity, setTotalInActivity] = useState(0);
  const [currentActivityCategoryId, setCurrentActivityCategoryId] = useState<
    string | null
  >(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [isCurrentCorrect, setIsCurrentCorrect] = useState<boolean | null>(
    null,
  );
  const [correctAnswerLetter, setCorrectAnswerLetter] = useState<string | null>(
    null,
  );
  const [roundResults, setRoundResults] = useState<{
    correct: number;
    wrong: number;
  }>({ correct: 0, wrong: 0 });
  const [showCelebration, setShowCelebration] = useState<any>(null);
  // Vidas/moedas espelham o backend (profiles) e são sincronizadas via updateStatsMutation
  const [lives, setLives] = useState(MAX_LIVES);
  const [coins, setCoins] = useState(0);
  const [nextLifeAt, setNextLifeAt] = useState<number | null>(null);
  const [timeToNextLife, setTimeToNextLife] = useState("00:00");
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const answeringRef = useRef(false); // trava contra respostas em disparo duplo (double click)
  const roundTallyRef = useRef({ correct: 0, wrong: 0 }); // acumula certos/errados da rodada sem re-render
  const currentRoundIdRef = useRef<string | null>(null); // guarda o ID da rodada atual, pra não aceitar respostas de rodadas antigas

  const [showRoundResult, setShowRoundResult] = useState<{
    correct: number;
    wrong: number;
    coins: number;
    xp: number;
  } | null>(null);

  // Achievements state
  const [achievements, setAchievements] =
    useState<Achievement[]>(INITIAL_ACHIEVEMENTS);
  const [xp, setXp] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Carrega o XP salvo do usuário assim que ele autentica
  useEffect(() => {
    if (!user) return; // sem usuário logado, não há o que buscar

    const loadXp = async () => {
      setIsLoading(true); // sinaliza que a busca do XP está em andamento
      const { data, error } = await supabase
        .from("profiles") // tabela de perfis do usuário
        .select("experience") // só precisa da coluna de experiência (XP)
        .eq("user_id", user.id) // filtra pelo usuário autenticado
        .single(); // espera exatamente uma linha (um perfil por usuário)

      if (data) {
        setXp(data.experience || 0); // usa o XP salvo, ou 0 se vier nulo/undefined
      }
      setIsLoading(false); // busca concluída (com ou sem sucesso)
    };

    loadXp(); // dispara a busca assim que o efeito roda
  }, [user]); // reexecuta sempre que o usuário mudar (login/logout)

  // Vidas, moedas, timestamp de próxima recarga de vida e data de nascimento (público) vindos do perfil
  const { data: profileStats } = useQuery({
    queryKey: ["profile-stats", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select(
          "quiz_lives, quiz_coins, quiz_next_life_at, avatar_url, date_of_birth",
        )
        .eq("user_id", user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  // Vidas e próxima recarga agora vêm do banco (fonte única de verdade), via get_life_state
  const { data: lifeState, refetch: refetchLifeState } = useQuery({
    queryKey: ["life-state", user?.id],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("get_life_state", {
        user_id_param: user!.id,
      });
      if (error) throw error;
      return data?.[0] as {
        quiz_lives: number;
        quiz_next_life_at: string | null;
      };
    },
    enabled: !!user,
  });

  // Sincroniza o estado local (usado só pra exibição) com o que o banco decidiu,
  // mas reforça a recarga em 15 minutos por vida para manter a regra do jogo consistente.
  useEffect(() => {
    if (!lifeState) return;
    setLives(lifeState.quiz_lives);

    if (lifeState.quiz_lives >= MAX_LIVES) {
      setNextLifeAt(null);
      setTimeToNextLife("00:00");
      return;
    }

    const serverNextLifeAt = lifeState.quiz_next_life_at
      ? new Date(lifeState.quiz_next_life_at).getTime()
      : null;

    setNextLifeAt(
      serverNextLifeAt && serverNextLifeAt > Date.now()
        ? serverNextLifeAt
        : Date.now() + LIFE_REGEN_MS,
    );
  }, [lifeState]);

  // Publico ("menor"/"adulto") derivado da idade, usado tanto para filtrar perguntas em
  // startRound() quanto para o RPC get_activity_progress calcular o progresso corretamente
  const audience = useMemo(() => {
    const birthDate = profileStats?.date_of_birth;
    if (!birthDate) return "adulto";
    const birth = new Date(birthDate);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age < 18 ? "menor" : "adulto";
  }, [profileStats?.date_of_birth]);

  // Moedas continuam vindo do profileStats; vidas e nextLifeAt são responsabilidade
  // do lifeState (get_life_state), sincronizado no useEffect acima.
  useEffect(() => {
    if (!profileStats) return;
    setCoins(profileStats.quiz_coins ?? 200);
  }, [profileStats]);

  // Tick de 1s: atualiza o contador regressivo e concede +1 vida a cada 15 minutos.
  useEffect(() => {
    if (!nextLifeAt) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const diff = nextLifeAt - now;

      if (diff <= 0) {
        setLives((prevLives) => {
          const recoveredLives = Math.min(prevLives + 1, MAX_LIVES);

          if (recoveredLives < MAX_LIVES) {
            const nextAt = Date.now() + LIFE_REGEN_MS;
            setNextLifeAt(nextAt);
            setTimeToNextLife("15:00");
          } else {
            setNextLifeAt(null);
            setTimeToNextLife("00:00");
          }

          return recoveredLives;
        });

        refetchLifeState();
      } else {
        const totalSeconds = Math.ceil(diff / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        setTimeToNextLife(`${minutes}:${seconds.toString().padStart(2, "0")}`);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [nextLifeAt, refetchLifeState]);

  // Busca os pontos totais do Quiz no Supabase
  const { data: totalPoints = 0 } = useQuery({
    queryKey: ["quiz-points", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("quiz_user_answers")
        .select("points_earned")
        .eq("user_id", user!.id);
      return (data || []).reduce((s, r) => s + r.points_earned, 0);
    },
    enabled: !!user,
  });

  //Game Settings
  const { data: gameSettings } = useQuery({
    queryKey: ["game-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("game_settings").select("*");
      return data || [];
    },
  });

  // Progresso real por atividade/tema, vindo da RPC get_activity_progress
  // (quantas perguntas cada tema tem e quantas já foram respondidas corretamente)
  interface ActivityProgress {
    category_id: string;
    name: string;
    order_index: number | null;
    activity_type: "tema" | "revisao";
    total_questoes: number;
    respondidas_certo: number;
  }

  const { data: activityProgress = [] } = useQuery({
    // audience entra na key: se o público mudar (ex: perfil carrega depois), refaz a busca
    queryKey: ["activity-progress", user?.id, audience],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_activity_progress", {
        user_id_param: user!.id,
        audience_param: audience,
      });
      if (error) throw error;
      return (data ?? []) as ActivityProgress[];
    },
    enabled: !!user,
  });

  // Gera posições em zigue-zague pra N espaços da trilha, sem depender de um
  // número fixo de nós — cresce/encolhe automaticamente conforme o banco.
  const BOARD_WIDTH = 980;
  const BOARD_HEIGHT = 300;
  const MARGIN_X = 90;
  const TOP_Y = 90;
  const BOTTOM_Y = 190;
  const NODE_SPACING = 240; // espaço horizontal mínimo por nó, o suficiente pra criar uma trilha ampla e arrastável

  // Mesma regra usada em startRound(): "atual" é o primeiro tema com conteúdo que ainda não foi 100% respondido corretamente. Temas com
  // 0 perguntas nunca contam como concluídos nem como atuais.
  const sortedActivityProgress = useMemo(
    () =>
      [...activityProgress].sort(
        (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0),
      ),
    [activityProgress],
  );

  // Cada tema vira 1 ou mais "espaços" na trilha (reforço), 1 espaço extra a cada
  // QUESTIONS_PER_TRAIL_SPACE perguntas do tema, até MAX_SPACES_PER_THEME. Quando não
  // sobra nenhum espaço incompleto, libera um espaço final de prática livre.
  const boardNodes = useMemo(() => {
    type BoardNode = {
      key: string;
      categoryId: string | null;
      label: string;
      themeName: string;
      isCompleted: boolean;
      isCurrent: boolean;
      isLocked: boolean;
      isPractice: boolean;
      hasContent: boolean;
    };
    const nodes: BoardNode[] = [];
    let currentAssigned = false;

    sortedActivityProgress.forEach((theme, themeIdx) => {
      const hasContent = theme.total_questoes > 0;
      if (!hasContent) {
        // Tema ainda sem perguntas cadastradas: 1 espaço bloqueado, "em breve"
        nodes.push({
          key: theme.category_id,
          categoryId: theme.category_id,
          label: theme.name,
          themeName: theme.name,
          isCompleted: false,
          isCurrent: false,
          isLocked: true,
          isPractice: false,
          hasContent: false,
        });
        return;
      }

      const spaceCount = Math.min(
        MAX_SPACES_PER_THEME,
        Math.max(
          1,
          Math.ceil(theme.total_questoes / QUESTIONS_PER_TRAIL_SPACE),
        ),
      );
      const perSpace = Math.ceil(theme.total_questoes / spaceCount);

      for (let s = 0; s < spaceCount; s++) {
        const spaceThreshold = Math.min(
          theme.total_questoes,
          perSpace * (s + 1),
        );
        const isCompleted = theme.respondidas_certo >= spaceThreshold;
        const isCurrent = !currentAssigned && !isCompleted;
        if (isCurrent) currentAssigned = true;

        nodes.push({
          key: `${theme.category_id}-${s}`,
          categoryId: theme.category_id,
          label: getTrailSpaceLabel(theme.name, s, themeIdx, false),
          themeName: theme.name,
          isCompleted,
          isCurrent,
          isLocked: !isCompleted && !isCurrent,
          isPractice: false,
          hasContent: true,
        });
      }
    });

    const hasIncomplete = nodes.some((n) => n.hasContent && !n.isCompleted);
    if (!hasIncomplete && nodes.some((n) => n.hasContent)) {
      nodes.push({
        key: "practice",
        categoryId: null,
        label: PRACTICE_TITLE,
        themeName: "Todos os temas",
        isCompleted: false,
        isCurrent: true,
        isLocked: false,
        isPractice: true,
        hasContent: true,
      });
    }

    return nodes;
  }, [sortedActivityProgress]);

  const completedSpacesCount = boardNodes.filter(
    (n) => n.hasContent && !n.isPractice && n.isCompleted,
  ).length;
  const totalSpacesCount = boardNodes.filter(
    (n) => n.hasContent && !n.isPractice,
  ).length;

  // A trilha sempre ocupa uma área maior que a tela, forçando a navegação horizontal
  // e deixando apenas alguns blocos visíveis ao mesmo tempo.
  const trailWidth = Math.max(
    BOARD_WIDTH,
    boardNodes.length * NODE_SPACING,
    960,
  );

  const boardNodePositions = useMemo(() => {
    const count = boardNodes.length;
    if (count === 0) return [];
    if (count === 1) return [{ x: MARGIN_X, y: BOTTOM_Y }];
    const spacing = (trailWidth - MARGIN_X * 2) / (count - 1);
    return Array.from({ length: count }, (_, i) => ({
      x: MARGIN_X + spacing * i,
      y: i % 2 === 0 ? BOTTOM_Y : TOP_Y,
    }));
  }, [boardNodes.length, trailWidth]);

  // Monta um <path> suave passando por todos os pontos, sem precisar
  // escrever comandos S manualmente pra cada novo espaço.
  const boardPathD = useMemo(() => {
    if (boardNodePositions.length === 0) return "";
    let d = `M ${boardNodePositions[0].x},${boardNodePositions[0].y}`;
    for (let i = 0; i < boardNodePositions.length - 1; i++) {
      const p0 = boardNodePositions[i];
      const p1 = boardNodePositions[i + 1];
      const dx = (p1.x - p0.x) / 2;
      d += ` C ${p0.x + dx},${p0.y} ${p1.x - dx},${p1.y} ${p1.x},${p1.y}`;
    }
    return d;
  }, [boardNodePositions]);

  // Permite arrastar a trilha horizontalmente com o mouse (touch já rola nativamente)
  const trailScrollRef = useRef<HTMLDivElement>(null);
  const trailDragRef = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const handleTrailPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trailScrollRef.current;
    if (!el) return;
    trailDragRef.current = {
      isDown: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleTrailPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const info = trailDragRef.current;
    const el = trailScrollRef.current;
    if (!info.isDown || !el) return;
    const dx = e.clientX - info.startX;
    if (Math.abs(dx) > 3) info.moved = true;
    el.scrollLeft = info.scrollLeft - dx;
  };

  const handleTrailPointerUp = () => {
    trailDragRef.current.isDown = false;
  };

  // Evita que soltar o arrasto seja interpretado como clique num nó da trilha
  const handleTrailClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (trailDragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      trailDragRef.current.moved = false;
    }
  };

  // Limite de ajudas configurável por tipo de atividade (fallback 2 se não configurado)
  const maxHelpsForType = (type: string) =>
    gameSettings?.find((s) => s.activity_type === type)?.max_helps ?? 2;

  // Help system state
  const [helpsUsed, setHelpsUsed] = useState(0);
  const [eliminatedOptions, setEliminatedOptions] = useState<string[]>([]);
  const [helpAnimation, setHelpAnimation] = useState<{
    style: AnimationStyle;
    imageUrl: string | null;
    letter: string;
  } | null>(null);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const optionRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [activeSection, setActiveSection] = useState<SectionId>("trilha");
  const [showBuyLivesModal, setShowBuyLivesModal] = useState(false);
  const LIFE_COST = 50;

  const currentMaxHelps = maxHelpsForType(roundType);

  // Curva de XP: cada nível exige BASE_XP * nivel^XP_EXPONENT de experiência.
  // O XP total acumulado é "consumido" nível a nível até sobrar o progresso do nível atual.
  const BASE_XP = 25;
  const XP_EXPONENT = 1.05;

  const { level, levelProgress, xpRequired, progressPercentage } =
    useMemo(() => {
      let lvl = 1;
      let progress = xp;
      let req = Math.round(BASE_XP * Math.pow(lvl, XP_EXPONENT));

      while (progress >= req) {
        progress -= req;
        lvl++;
        req = Math.round(BASE_XP * Math.pow(lvl, XP_EXPONENT));
      }

      return {
        level: lvl,
        levelProgress: progress,
        xpRequired: req,
        progressPercentage: (progress / req) * 100,
      };
    }, [xp]);

  // All user answers for stats
  const { data: userAnswers = [] } = useQuery({
    queryKey: ["quiz-answers", user?.id],
    queryFn: async () => {
      const { data: answers } = await supabase
        .from("quiz_user_answers")
        .select("*")
        .eq("user_id", user!.id);

      if (!answers || answers.length === 0) return [];

      const mcIds = answers
        .filter((a: any) => a.question_source === "quiz_questions")
        .map((a: any) => a.question_id);

      let categoryByQuestionId: Record<string, string | undefined> = {};
      if (mcIds.length > 0) {
        const { data: questionsData } = await supabase
          .from("quiz_questions")
          .select("id, quiz_categories(name)")
          .in("id", mcIds);

        (questionsData || []).forEach((q: any) => {
          categoryByQuestionId[q.id] = q.quiz_categories?.name;
        });
      }

      return answers.map((a: any) => ({
        ...a,
        quiz_questions:
          a.question_source === "quiz_questions"
            ? { quiz_categories: { name: categoryByQuestionId[a.question_id] } }
            : null,
      }));
    },
    enabled: !!user,
  });

  const { data: userAchievements } = useQuery({
    queryKey: ["user-achievements", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("usuario_conquistas")
        .select("*")
        .eq("usuario_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  // Mescla o progresso salvo no banco (usuario_conquistas) com a lista local de conquistas
  useEffect(() => {
    if (userAchievements && userAchievements.length > 0) {
      setAchievements((prev) =>
        prev.map((ach) => {
          const saved = userAchievements.find(
            (ua) => ua.conquista_id === ach.id,
          );
          return saved
            ? {
                ...ach,
                currentProgress: saved.progresso_atual,
                isUnlocked: saved.desbloqueado,
              }
            : ach;
        }),
      );
    }
  }, [userAchievements]);

  // Correctly answered question IDs (to exclude)
  const correctQuestionIds = userAnswers
    .filter((a: any) => a.is_correct && a.question_source === "quiz_questions")
    .map((a: any) => a.question_id);

  // Days streak (unique days with 6+ answers)
  const dayStreak = (() => {
    const dayMap: Record<string, number> = {};
    userAnswers.forEach((a: any) => {
      const day = a.answered_at?.slice(0, 10);
      if (day) dayMap[day] = (dayMap[day] || 0) + 1;
    });
    return Object.values(dayMap).filter((c) => c >= 6).length;
  })();

  // Today's answers count
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayAnswers = userAnswers.filter(
    (a: any) => a.answered_at?.slice(0, 10) === todayStr,
  ).length;
  const todayComplete = todayAnswers >= 6;

  // Stats by category
  const categoryStats = (() => {
    const map: Record<string, { total: number; correct: number }> = {};
    userAnswers.forEach((a: any) => {
      const catName =
        (a as any).quiz_questions?.quiz_categories?.name || "Sem categoria";
      if (!map[catName]) map[catName] = { total: 0, correct: 0 };
      map[catName].total++;
      if (a.is_correct) map[catName].correct++;
    });
    return Object.entries(map).map(([name, v]) => ({
      name,
      pct: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
      total: v.total,
      correct: v.correct,
    }));
  })();

  const totalCorrect = userAnswers.filter((a: any) => a.is_correct).length;
  const totalAnswered = userAnswers.length;
  const overallPct =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  // Avatars
  const { data: allAvatars = [] } = useQuery({
    queryKey: ["avatars"],
    queryFn: async () => {
      const { data } = await supabase
        .from("avatars")
        .select("*")
        .order("min_points", { ascending: true });
      return data || [];
    },
  });

  const { data: earnedAvatars = [] } = useQuery({
    queryKey: ["user-avatars", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_avatars")
        .select("*, avatars(*)")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const earnedAvatarIds = earnedAvatars.map((ea: any) => ea.avatar_id);

  // Determine if user has ANY earned avatar (enables help)
  const hasAnyAvatar = earnedAvatars.length > 0;

  // Ajuda só fica disponível se o usuário tem avatar, ainda tem ajudas no limite,
  // não respondeu a pergunta atual e não há animação em andamento
  const canUseHelp =
    hasAnyAvatar && helpsUsed < currentMaxHelps && !answered && !helpAnimation;

  // Concede avatares por faixa de pontos assim que o usuário atinge o mínimo exigido
  const checkNewAvatars = useCallback(
    async (currentPoints: number) => {
      const pointAvatars = allAvatars.filter(
        (a: any) =>
          a.group_type === "quiz_points" &&
          a.min_points <= currentPoints &&
          !earnedAvatarIds.includes(a.id),
      );
      for (const avatar of pointAvatars) {
        const { error } = await supabase
          .from("user_avatars")
          .insert({ user_id: user!.id, avatar_id: avatar.id });
        if (!error) {
          setShowCelebration(avatar);
          try {
            confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
          } catch {}
          qc.invalidateQueries({ queryKey: ["user-avatars"] });
        }
      }
    },
    [allAvatars, earnedAvatarIds, user, qc],
  );

  // Monta a fila de perguntas do tema atual e inicia a rodada:
  // 1) usa o público (menor/adulto) já calculado a partir do perfil, para filtrar perguntas adequadas
  // 2) descobre o tema atual (mesma regra usada para montar boardNodes)
  // 3) busca perguntas de alternativas, preencher e verifica se há matching disponivel
  // 4) embaralha tudo e ativa o quiz
  const startRound = async (categoryIdOverride?: string | null) => {
    if (lives <= 0) {
      setShowBuyLivesModal(true);
      return;
    }
    const current = [...sortedActivityProgress].find((a) => {
      if (!a.category_id) return false;
      if (categoryIdOverride && a.category_id !== categoryIdOverride)
        return false;
      return a.total_questoes > 0 && a.respondidas_certo < a.total_questoes;
    });

    if (!current) {
      toast({ title: "Você concluiu todas as atividades disponíveis! 🎉" });
      return;
    }

    const categoryId = current.category_id;

    const { data: mcQuestions, error: mcError } = await supabase
      .from("quiz_questions")
      .select("*")
      .eq("category_id", categoryId)
      .eq("is_active", true)
      .in("audience", [audience, "geral"])
      .neq("answer_type", "matching");

    if (mcError) {
      toast({ title: "Erro ao carregar perguntas.", variant: "destructive" });
      return;
    }

    const { data: palavraQuestions, error: palavraError } = await supabase
      .from("quiz_palavra")
      .select("*")
      .eq("category_id", categoryId);

    if (palavraError) {
      toast({ title: "Erro ao carregar perguntas.", variant: "destructive" });
      return;
    }

    const { data: matchingCheck } = await supabase
      .from("quiz_questions")
      .select("id")
      .eq("category_id", categoryId)
      .eq("answer_type", "matching")
      .eq("is_active", true)
      .in("audience", [audience, "geral"])
      .limit(1);

    const queue: {
      kind: "alternativas" | "preencha" | "matching";
      data: any;
      categoryId?: string;
    }[] = [
      ...(mcQuestions ?? []).map((q) => ({
        kind: "alternativas" as const,
        data: q,
      })),
      ...(palavraQuestions ?? []).map((q) => ({
        kind: "preencha" as const,
        data: q,
      })),
      ...(matchingCheck && matchingCheck.length > 0
        ? [{ kind: "matching" as const, data: null, categoryId }]
        : []),
    ];

    if (queue.length === 0) {
      toast({
        title: "Nenhuma pergunta disponível nesta atividade no momento.",
        variant: "destructive",
      });
      return;
    }

    // Sorteia um tamanho de rodada entre MIN e MAX perguntas (limitado ao que existe disponível)
    const shuffledPool = shuffleArray(queue);
    const roundSize = Math.min(
      shuffledPool.length,
      randomInt(MIN_QUESTIONS_PER_ROUND, MAX_QUESTIONS_PER_ROUND),
    );
    const shuffledQueue = shuffledPool.slice(0, roundSize);

    const { data: roundId, error: roundError } = await (supabase.rpc as any)(
      "open_quiz_round",
      { p_category_id: categoryId },
    );

    if (roundError || !roundId) {
      toast({ title: "Erro ao iniciar rodada.", variant: "destructive" });
      return;
    }

    currentRoundIdRef.current = roundId;

    roundTallyRef.current = { correct: 0, wrong: 0 };
    setCurrentActivityCategoryId(categoryId);

    setRoundQuestions(shuffledQueue);
    setTotalInActivity(shuffledQueue.length);
    setRoundType(shuffledQueue[0].kind);
    setSelectedAnswer(null);
    setAnswered(false);
    setRoundResults({ correct: 0, wrong: 0 });
    setHelpsUsed(0);
    setEliminatedOptions([]);
    setHelpAnimation(null);
    setQuizActive(true);
  };

  // Atividade de prática livre: liberada quando todos os temas com conteúdo já foram
  // concluídos. Mistura alternativas e preencher de TODAS as categorias, sem repetir
  // sempre o mesmo tema, limitada a PRACTICE_ROUND_SIZE perguntas por sessão.
  const startPracticeRound = async () => {
    if (lives <= 0) {
      setShowBuyLivesModal(true);
      return;
    }
    const { data: mcQuestions, error: mcError } = await supabase
      .from("quiz_questions")
      .select("*")
      .eq("is_active", true)
      .in("audience", [audience, "geral"])
      .neq("answer_type", "matching");

    if (mcError) {
      toast({ title: "Erro ao carregar perguntas.", variant: "destructive" });
      return;
    }

    const { data: palavraQuestions, error: palavraError } = await supabase
      .from("quiz_palavra")
      .select("*");

    if (palavraError) {
      toast({ title: "Erro ao carregar perguntas.", variant: "destructive" });
      return;
    }

    const pool: {
      kind: "alternativas" | "preencha" | "matching";
      data: any;
      categoryId?: string;
    }[] = [
      ...(mcQuestions ?? []).map((q) => ({
        kind: "alternativas" as const,
        data: q,
      })),
      ...(palavraQuestions ?? []).map((q) => ({
        kind: "preencha" as const,
        data: q,
      })),
    ];

    if (pool.length === 0) {
      toast({
        title: "Ainda não há perguntas suficientes para a prática livre.",
        variant: "destructive",
      });
      return;
    }

    const shuffledQueue = shuffleArray(pool).slice(
      0,
      Math.min(pool.length, PRACTICE_ROUND_SIZE),
    );

    roundTallyRef.current = { correct: 0, wrong: 0 };
    setCurrentActivityCategoryId(null);
    setRoundQuestions(shuffledQueue);
    setTotalInActivity(shuffledQueue.length);
    setRoundType(shuffledQueue[0].kind);
    setSelectedAnswer(null);
    setAnswered(false);
    setRoundResults({ correct: 0, wrong: 0 });
    setHelpsUsed(0);
    setEliminatedOptions([]);
    setHelpAnimation(null);
    setQuizActive(true);
  };

  // Fecha a rodada e exibe o modal de resultado (chamada apenas quando a fila esvazia, em nextQuestion)
  const finishRound = (
    correct: number,
    wrong: number,
    coinsEarned: number,
    xpEarned: number,
  ) => {
    setQuizActive(false);

    setShowRoundResult({
      correct,
      wrong,
      coins: coinsEarned,
      xp: xpEarned,
    });
  };

  const handleMatchingFinish = (
    correctCount: number,
    wrongAttempts: number,
    allCompleted: boolean,
  ) => {
    // Matching agora é só mais um item da fila da atividade — a recompensa
    // é calculada uma vez só, quando a atividade inteira termina (em nextQuestion).
    // Passamos o resultado direto como parâmetro em vez de depender de estado
    // recém-atualizado, pra evitar ler um valor desatualizado.
    nextQuestion(allCompleted);
  };
  // Use help: elimina uma alternativa errada da pergunta atual, com animação do animal/avatar
  const useHelp = () => {
    if (!canUseHelp || !roundQuestions[0]) return;
    if (earnedAvatars.length > 1) {
      setShowAvatarPicker(true);
      return;
    }
    // Only one avatar, use it directly
    const first = earnedAvatars[0] as any;
    triggerHelpWithAvatar(first);
  };

  // Sorteia uma alternativa incorreta ainda disponível e dispara a animação do avatar escolhido
  const triggerHelpWithAvatar = (avatarData: any) => {
    setShowAvatarPicker(false);
    const name = avatarData.avatars?.name || "";
    const imageUrl = avatarData.avatars?.image_url || null;
    const resolved = resolveAnimalForAvatar(name);
    const availableOptions = ["A", "B", "C", "D"].filter(
      (letter) =>
        roundQuestions[0]?.data?.[`option_${letter.toLowerCase()}`] &&
        !eliminatedOptions.includes(letter),
    );
    if (availableOptions.length === 0) return;
    const targetLetter =
      availableOptions[Math.floor(Math.random() * availableOptions.length)];
    setHelpAnimation({
      style: resolved.style,
      imageUrl: resolved.image || imageUrl,
      letter: targetLetter,
    });
  };

  // Ao terminar a animação, efetivamente elimina a alternativa e consome uma ajuda
  const onHelpAnimationComplete = useCallback(() => {
    if (helpAnimation) {
      setEliminatedOptions((prev) => [...prev, helpAnimation.letter]);
      setHelpsUsed((prev) => prev + 1);
      setHelpAnimation(null);
    }
  }, [helpAnimation]);

  //AchievmentMutation: persiste progresso/desbloqueio de uma conquista no Supabase
  const saveAchievementMutation = useMutation({
    mutationFn: async (data: {
      id: string;
      progress: number;
      unlocked: boolean;
    }) => {
      const { error } = await supabase.from("usuario_conquistas").upsert(
        {
          usuario_id: user!.id,
          conquista_id: data.id,
          progresso_atual: data.progress,
          desbloqueado: data.unlocked,
          desbloqueado_em: data.unlocked ? new Date().toISOString() : null,
        },
        { onConflict: "usuario_id,conquista_id" },
      );
      if (error) throw error;
    },
    onError: (error) => {
      console.error("Erro ao salvar conquista:", error);
    },
  });

  // Answer mutation: valida a resposta de perguntas "alternativas"/"matching" no backend (evita trapaça no client)
  const validateMutation = useMutation({
    mutationFn: async ({
      questionId,
      selected,
      source,
    }: {
      questionId: string | number;
      selected: string;
      source: "quiz_questions" | "quiz_palavra";
    }) => {
      const { data, error } = await supabase.functions.invoke(
        "validate-quiz-answer",
        {
          body: { question_id: questionId, selected_answer: selected, source },
        },
      );
      if (error) throw error;
      return data as { is_correct: boolean; correct_answer: string }; // adicionado correct_answer
    },
    onError: (error) => {
      console.error("Erro ao validar resposta:", error);
    },
  });

  //Stats Mutation: grava vidas/moedas/XP atualizados no perfil do usuário
  const updateStatsMutation = useMutation({
    mutationFn: async (newData: {
      quiz_coins?: number;
      experience?: number;
      quiz_lives?: number;
      quiz_next_life_at?: string | null;
    }) => {
      const { error } = await supabase
        .from("profiles")
        .update(newData)
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onError: (error) => {
      console.error("Erro ao atualizar stats do perfil:", error);
    },
  });

  // Perguntas de "alternativas" e "matching" moram em quiz_questions (id uuid),
  // então respostas delas vão em quiz_user_answers normalmente.
  const answerMutation = useMutation({
    mutationFn: async ({
      questionId,
      selected,
      isCorrect,
      source,
    }: {
      questionId: string;
      selected: string;
      isCorrect: boolean;
      source: string;
    }) => {
      const { error } = await supabase.from("quiz_user_answers").insert({
        user_id: user!.id,
        question_id: questionId,
        question_source: source,
        selected_answers: selected,
        is_correct: isCorrect,
        points_earned: isCorrect ? 5 : 0,
        round_id: currentRoundIdRef.current,
      } as any);
      if (error) throw error;
    },
    onError: (error) => {
      console.error("Erro ao salvar resposta em quiz_user_answers:", error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quiz-points"] });
      qc.invalidateQueries({ queryKey: ["quiz-answers"] });
      qc.invalidateQueries({ queryKey: ["activity-progress"] });
    },
  });

  const answerPalavraMutation = useMutation({
    mutationFn: async ({
      questionId,
      selected,
      isCorrect,
    }: {
      questionId: number;
      selected: string;
      isCorrect: boolean;
    }) => {
      const { error } = await supabase
        .from("quiz_palavra_user_answers")
        .insert({
          user_id: user!.id,
          question_id: questionId,
          selected_answer: selected,
          is_correct: isCorrect,
          points_earned: isCorrect ? 5 : 0,
          round_id: currentRoundIdRef.current,
        } as any);
      if (error) throw error;
    },
    onError: (error) => {
      console.error(
        "Erro ao salvar resposta em quiz_palavra_user_answers:",
        error,
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["activity-progress"] });
    },
  });

  // Incrementa o progresso de uma conquista e, se ela cruzar a meta, desbloqueia,
  // paga recompensa (moedas/XP) e mostra toast + confete
  const updateAchievementProgress = useCallback(
    (achievementId: string, progressToAdd: number) => {
      setAchievements((prev) => {
        let unlockedAny = false;
        let earnedCoins = 0;
        let earnedXp = 0;
        let unlockedTitle = "";

        const nextState = prev.map((ach) => {
          if (ach.id !== achievementId || ach.isUnlocked) return ach;

          const newProgress = Math.min(
            ach.currentProgress + progressToAdd,
            ach.target,
          );
          const isNowUnlocked = newProgress >= ach.target;

          saveAchievementMutation.mutate({
            id: ach.id,
            progress: newProgress,
            unlocked: isNowUnlocked,
          });

          if (isNowUnlocked) {
            unlockedAny = true;
            earnedCoins = ach.rewardCoins;
            earnedXp = ach.rewardXp;
            unlockedTitle = ach.title;
          }

          return {
            ...ach,
            currentProgress: newProgress,
            isUnlocked: isNowUnlocked,
          };
        });

        if (unlockedAny) {
          setCoins((prevCoins) => {
            const newCoins = prevCoins + earnedCoins;
            setXp((prevXp) => {
              const newXp = prevXp + earnedXp;
              updateStatsMutation.mutate({
                quiz_coins: newCoins,
                experience: newXp,
              });
              return newXp;
            });
            return newCoins;
          });

          toast({
            title: "🏆 Conquista desbloqueada!",
            description: `${unlockedTitle} - Ganhou ${earnedCoins} moedas e ${earnedXp} XP!`,
          });
          try {
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
          } catch {}
        }

        return nextState;
      });
    },
    [toast, saveAchievementMutation, updateStatsMutation],
  );

  //Achievment test: trigger "O Tempo Voa" after 10 seconds on this tab
  useEffect(() => {
    const timer = setTimeout(() => {
      updateAchievementProgress("time_test", 1);
    }, 10000);
    return () => clearTimeout(timer);
  }, [updateAchievementProgress]);

  const handleAnswer = async (option: string) => {
    // Bloqueia resposta se já respondeu, a opção foi eliminada por ajuda, sem vidas, ou já há envio em curso
    if (
      answered ||
      eliminatedOptions.includes(option) ||
      lives <= 0 ||
      answeringRef.current
    ) {
      if (lives <= 0) {
        setShowBuyLivesModal(true);
      }
      return;
    }

    answeringRef.current = true;
    setIsSubmittingAnswer(true);
    setSelectedAnswer(option);
    setAnswered(true);

    const q = roundQuestions[0]?.data;
    try {
      let isCorrect: boolean;
      let correctLetter: string | null;

      // Ambos os tipos validam no backend via edge function, pra não expor a resposta certa no client
      const validation = await validateMutation.mutateAsync({
        questionId: q.id,
        selected: option,
        source: roundType === "preencha" ? "quiz_palavra" : "quiz_questions",
      });
      isCorrect = validation.is_correct;
      correctLetter = validation.correct_answer ?? null;

      setIsCurrentCorrect(isCorrect);
      setCorrectAnswerLetter(correctLetter);

      updateAchievementProgress("primeira_resposta", 1);

      if (roundType === "preencha") {
        answerPalavraMutation.mutate({
          questionId: q.id,
          selected: option,
          isCorrect,
        });
      } else {
        answerMutation.mutate({
          questionId: q.id,
          selected: option,
          isCorrect,
          source: "quiz_questions",
        });
      }

      if (!isCorrect) {
        const { data: lifeData, error: lifeError } = await (
          supabase.rpc as any
        )("take_life_damage", { user_id_param: user!.id });
        if (!lifeError && lifeData?.[0]) {
          const result = lifeData[0];
          setLives(result.quiz_lives);
          if (result.quiz_lives < MAX_LIVES) {
            refetchLifeState();
          } else {
            setNextLifeAt(null);
          }
          if (result.quiz_lives === 0) {
            setShowBuyLivesModal(true);
          }
        }
      }

      if (isCorrect) {
        updateAchievementProgress("correta_5", 1);
      }
    } finally {
      answeringRef.current = false;
      setIsSubmittingAnswer(false);
    }
  };

  // Desconta vida em caso de erro no jogo de matching (não passa pelo fluxo de handleAnswer)
  const handleMatchingWrongAttempt = async () => {
    const { data: lifeData, error: lifeError } = await (supabase.rpc as any)(
      "take_life_damage",
      { user_id_param: user!.id },
    );
    if (!lifeError && lifeData?.[0]) {
      const result = lifeData[0];
      setLives(result.quiz_lives);
      if (result.quiz_lives < MAX_LIVES) {
        refetchLifeState();
      } else {
        setNextLifeAt(null);
      }
      if (result.quiz_lives === 0) {
        setShowBuyLivesModal(true);
      }
    }
  };

  // nextQuestion() fica só responsável por atualizar a fila e resetar o estado da pergunta
  const nextQuestion = async (wasCorrectOverride?: boolean) => {
    const wasCorrect = wasCorrectOverride ?? isCurrentCorrect ?? false;

    setRoundQuestions((prevQueue) => {
      const [current, ...rest] = prevQueue;
      const newQueue = wasCorrect ? rest : [...rest, current];

      if (newQueue.length === 0) {
        setQuizActive(false);
      } else {
        setRoundType(newQueue[0].kind);
      }

      return newQueue;
    });

    setSelectedAnswer(null);
    setAnswered(false);
    setIsCurrentCorrect(null);
    setCorrectAnswerLetter(null);
    setEliminatedOptions([]);
    setHelpAnimation(null);
  };

  // novo: efeito separado, só ele decide fechar a rodada
  useEffect(() => {
    if (roundQuestions.length === 0 && currentRoundIdRef.current) {
      closeRoundNow();
    }
  }, [roundQuestions]);

  // a lógica que hoje está dentro do "if (queueEmptied)" vira essa função à parte
  const closeRoundNow = async () => {
    const roundId = currentRoundIdRef.current;
    if (!roundId) return;

    const { data: closeData, error: closeError } = await (supabase.rpc as any)(
      "close_quiz_round",
      { p_round_id: roundId },
    );

    if (closeError || !closeData?.[0]) {
      toast({ title: "Erro ao fechar rodada.", variant: "destructive" });
      return;
    }

    const { correct, wrong, coins_earned: coinsEarned } = closeData[0];
    const xpEarned = correct * 5;

    setCoins((prev) => prev + coinsEarned);
    currentRoundIdRef.current = null;

    checkNewAvatars(totalPoints + xpEarned);

    finishRound(correct, wrong, coinsEarned, xpEarned);
    qc.invalidateQueries({ queryKey: ["activity-progress"] });
  };

  // Troca moedas por 1 vida extra, respeitando o limite de MAX_LIVES
  const buyLife = async () => {
    const { data, error } = await (supabase.rpc as any)("buy_life", {
      user_id_param: user!.id,
    });

    if (error || !data?.[0]) {
      toast({ title: "Erro ao comprar vida.", variant: "destructive" });
      return;
    }

    const result = data[0];

    if (result.reason === "insufficient_coins") {
      toast({
        title: "Moedas insuficientes",
        description: `Você precisa de ${LIFE_COST} moedas para comprar uma vida.`,
        variant: "destructive",
      });
      return;
    }

    if (result.reason === "already_full") {
      toast({ title: "Suas vidas já estão cheias." });
      return;
    }

    setLives(result.quiz_lives);
    setCoins(result.quiz_coins);
    refetchLifeState(); // sincroniza nextLifeAt (pode ter zerado se atingiu o máximo)
    setShowBuyLivesModal(false);
  };

  // Abandona a rodada sem penalidade extra; vidas continuam regenerando normalmente
  const quitRound = () => {
    setShowBuyLivesModal(false);
    setQuizActive(false);
    toast({
      title: "Você saiu da atividade.",
      description: "Suas vidas vão recarregar com o tempo.",
    });
  };

  const currentQ = roundQuestions[0]?.data;

  const shuffledOptionMap = useMemo(() => {
  const sourceLetters = ["A", "B", "C", "D"];
  for (let i = sourceLetters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [sourceLetters[i], sourceLetters[j]] = [sourceLetters[j], sourceLetters[i]];
  }
  const map: Record<string, string> = {};
  ["A", "B", "C", "D"].forEach((displayLetter, idx) => {
    map[displayLetter] = sourceLetters[idx];
  });
  return map;
}, [currentQ?.id]);

  const sectionTabs: Array<{ id: SectionId; label: string }> = [
    { id: "trilha", label: "Trilha" },
    { id: "estatisticas", label: "Estatísticas" },
    { id: "conquistas", label: "Conquistas" },
    { id: "lojinha", label: "Lojinha" },
  ];

  const HeaderStatus = () => (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="space-y-1">
        <h2 className="text-[30px] font-extrabold text-[#27324A] leading-tight tracking-tight">
          Arena da Trilha 🚀
        </h2>
        <p className="text-[15px] font-medium text-[#697386]">
          Escolha o próximo ponto e avance no mapa como em um jogo.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-gradient-to-br from-[#FFF7CF] via-[#FFE08A] to-[#FFB800] text-[#8A5300] px-4 py-2.5 rounded-full border border-[#FFD98A] shadow-[0_6px_0_#C97A00,0_10px_18px_rgba(255,184,0,0.25)]">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFDD70] shadow-[inset_0_2px_3px_rgba(255,255,255,0.8)]">
            <Coins className="w-4 h-4 text-[#8A5300]" />
          </div>
          <span className="font-black text-[15px] tabular-nums">{coins}</span>
        </div>
        <div className="flex items-center gap-2 bg-gradient-to-br from-[#FFE8E8] via-[#FFB7B7] to-[#FF6B6B] text-[#8A1F1F] px-4 py-2.5 rounded-full border border-[#FF8A8A] shadow-[0_6px_0_#C93A3A,0_10px_18px_rgba(255,107,107,0.25)]">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFEBEB] shadow-[inset_0_2px_3px_rgba(255,255,255,0.8)]">
            <Heart className="w-4 h-4" fill="currentColor" stroke="none" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-[15px] tabular-nums leading-none">
              {lives}/{MAX_LIVES}
            </span>
            {lives < MAX_LIVES && (
              <span className="text-[10px] leading-none mt-0.5 opacity-80">
                {timeToNextLife}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const SectionTabs = () => (
    <div className="flex flex-wrap gap-2">
      {sectionTabs.map((tab) => {
        const isActive = activeSection === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSection(tab.id)}
            className={`rounded-2xl px-4 py-2 text-sm font-extrabold uppercase tracking-[0.08em] transition-all ${
              isActive
                ? "bg-gradient-to-r from-[#4F6BFF] via-[#3B82F6] to-[#06B6D4] text-white border border-[#3553F6] shadow-[0_8px_18px_rgba(79,107,255,0.24)]"
                : "bg-white text-[#4F5B71] border border-[#DCE6F8] hover:border-[#4F6BFF] hover:text-[#4F6BFF]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  const TrailContent = () => (
    <>
      {!quizActive ? (
        <div className="bg-gradient-to-br from-[#0B2240] via-[#123A5E] to-[#1B5A8C] rounded-[28px] p-6 md:p-8 border border-[#5FD4FF] shadow-[0_24px_80px_rgba(3,11,23,0.45)] relative overflow-hidden mt-4">
          <div className="absolute -top-10 -right-10 h-36 w-36 rounded-full bg-[#34D399]/20 blur-3xl" />
          <div className="absolute bottom-0 left-6 h-28 w-28 rounded-full bg-[#FDE047]/20 blur-3xl" />
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)",
              backgroundSize: "18px 18px",
            }}
          />

          <div className="flex items-start justify-between mb-4 relative z-10">
            <div>
              <span className="inline-flex items-center gap-2 bg-gradient-to-r from-[#2DD4BF] via-[#22D3EE] to-[#60A5FA] text-[#06223E] text-[11px] font-black px-3 py-1.5 rounded-full uppercase tracking-[0.2em] shadow-[0_8px_20px_rgba(34,211,238,0.35)]">
                🗺️ Mapa de Aprendizado
              </span>
              <p className="text-sm text-[#D8EBFF] mt-2 font-medium">
                Arraste para o lado, toque no ponto com ▶ e conclua missões para
                liberar o próximo.
              </p>
            </div>
            <span className="text-[11px] font-black text-[#0B2240] bg-[#FDE047] px-3 py-1.5 rounded-full whitespace-nowrap shadow-[0_6px_0_#CA8A04] border border-[#FACC15]">
              {completedSpacesCount}/{totalSpacesCount}
            </span>
          </div>

          <div className="relative z-10 mb-4 grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="rounded-xl border border-[#93C5FD] bg-white/10 backdrop-blur px-3 py-2">
              <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#BAE6FD]">
                Atual
              </p>
              <p className="text-[12px] font-semibold text-white">
                Ponto com ▶
              </p>
            </div>
            <div className="rounded-xl border border-[#86EFAC] bg-white/10 backdrop-blur px-3 py-2">
              <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#BBF7D0]">
                Concluido
              </p>
              <p className="text-[12px] font-semibold text-white">
                Ponto com ✓
              </p>
            </div>
            <div className="rounded-xl border border-[#FCA5A5] bg-white/10 backdrop-blur px-3 py-2">
              <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#FECACA]">
                Bloqueado
              </p>
              <p className="text-[12px] font-semibold text-white">
                Ponto com cadeado
              </p>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-white/10 backdrop-blur px-3 py-2">
              <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#FEF08A]">
                Treino
              </p>
              <p className="text-[12px] font-semibold text-white">
                Ponto com ✨
              </p>
            </div>
          </div>

          <div
            ref={trailScrollRef}
            className="relative w-full overflow-x-auto pb-3 cursor-grab active:cursor-grabbing select-none rounded-2xl border border-white/20 bg-[#06162B]/40"
            onPointerDown={handleTrailPointerDown}
            onPointerMove={handleTrailPointerMove}
            onPointerUp={handleTrailPointerUp}
            onPointerLeave={handleTrailPointerUp}
            onClickCapture={handleTrailClickCapture}
          >
            <div
              className="relative"
              style={{
                width: trailWidth,
                minWidth: "100%",
                height: BOARD_HEIGHT,
              }}
            >
              <svg
                viewBox={`0 0 ${trailWidth} ${BOARD_HEIGHT}`}
                className="absolute inset-0 w-full h-full"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient
                    id="trailGradient"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="50%" stopColor="#FDE047" />
                    <stop offset="100%" stopColor="#FB7185" />
                  </linearGradient>
                </defs>
                {boardPathD && (
                  <>
                    <path
                      d={boardPathD}
                      fill="none"
                      stroke="url(#trailGradient)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray="5 14"
                    />
                    <path
                      d={boardPathD}
                      fill="none"
                      stroke="rgba(255,255,255,0.9)"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </svg>

              {boardNodes.map((node, idx) => {
                const {
                  isCompleted,
                  isCurrent,
                  isLocked,
                  isPractice,
                  hasContent,
                } = node;
                const pos =
                  boardNodePositions[idx] ??
                  boardNodePositions[boardNodePositions.length - 1];
                const onActivate = () => {
                  if (isPractice) {
                    startPracticeRound();
                    return;
                  }
                  startRound(node.categoryId);
                };

                return (
                  <div
                    key={node.key}
                    className="absolute flex flex-col items-center -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${(pos.x / trailWidth) * 100}%`,
                      top: `${(pos.y / BOARD_HEIGHT) * 100}%`,
                    }}
                  >
                    <div className="relative">
                      <button
                        type="button"
                        disabled={!isCurrent}
                        onClick={isCurrent ? onActivate : undefined}
                        title={
                          hasContent
                            ? node.isPractice
                              ? node.label
                              : `${node.themeName} · ${node.label}`
                            : `${node.label} (em breve)`
                        }
                        className={`relative flex items-center justify-center rounded-[28px] border-[4px] border-white shadow-[0_12px_24px_rgba(15,23,42,0.16)] transition-all duration-300
                          ${isCurrent ? "w-[84px] h-[84px] cursor-pointer active:scale-95 hover:-translate-y-1 hover:scale-105" : "w-[66px] h-[66px]"}
                          ${isCompleted ? "bg-gradient-to-br from-[#4F6BFF] to-[#33C7FF] shadow-[0_16px_32px_rgba(79,107,255,0.35)]" : ""}
                          ${isCurrent && isPractice ? "bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#0EA5E9] shadow-[0_16px_38px_rgba(22,163,74,0.32)]" : ""}
                          ${isCurrent && !isPractice ? "bg-gradient-to-br from-[#FFB800] via-[#FF7A00] to-[#FF4D8D] shadow-[0_16px_38px_rgba(255,122,0,0.32)]" : ""}
                          ${isLocked ? "bg-gradient-to-br from-[#F1F5FF] to-[#DDE6FF] cursor-not-allowed" : ""}
                        `}
                      >
                        <span
                          className={`absolute inset-0 rounded-[24px] ${isCurrent ? "bg-white/20" : "bg-white/10"}`}
                        />
                        {isCurrent && (
                          <span
                            className={`absolute -inset-2 rounded-[32px] ${isPractice ? "bg-[#16A34A]/30" : "bg-[#FFB800]/30"} animate-pulse`}
                          />
                        )}
                        {isCompleted && (
                          <CheckCircle className="w-6 h-6 text-white relative" />
                        )}
                        {isCurrent && isPractice && (
                          <Sparkles className="w-7 h-7 text-white relative" />
                        )}
                        {isCurrent && !isPractice && (
                          <Play className="w-7 h-7 text-white fill-current ml-0.5 relative" />
                        )}
                        {isLocked && (
                          <Lock className="w-5 h-5 text-[#FF4D4F] relative" />
                        )}
                        {!isCurrent && !isCompleted && !isLocked && (
                          <span className="text-white/90 text-[11px] font-black">
                            {idx + 1}
                          </span>
                        )}
                      </button>
                      {isCurrent && (
                        <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#FDE047] text-[10px] font-black text-[#0B2240] shadow-[0_4px_0_#CA8A04]">
                          GO
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-3 max-w-[136px] rounded-xl px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-center leading-tight shadow-sm border ${
                        isLocked
                          ? "bg-[#F3F6FF] text-[#8C96AD] border-[#E6ECFF]"
                          : isCurrent
                            ? "bg-gradient-to-r from-[#FFF2C8] to-[#FFE4B3] text-[#A16000] border-[#FFD98A]"
                            : "bg-white/90 text-[#27324A] border-[#E5EAF8]"
                      }`}
                    >
                      {node.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 mt-4 flex items-center justify-between rounded-[22px] border border-[#34D399] bg-gradient-to-br from-[#0B3D2A] via-[#116149] to-[#178367] p-3 shadow-[0_10px_24px_rgba(3,30,20,0.35)]">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="flex h-16 w-16 items-center justify-center rounded-[18px] border-[4px] border-[#16A34A] bg-gradient-to-br from-[#DCFCE7] via-[#86EFAC] to-[#4ADE80] p-1 shadow-[0_10px_0_#15803D,0_16px_28px_rgba(22,163,74,0.24)]">
                  {profileStats?.avatar_url ? (
                    <img
                      src={profileStats.avatar_url}
                      alt="Seu avatar"
                      className="h-full w-full rounded-[12px] object-cover"
                    />
                  ) : (
                    <span className="text-lg font-black text-[#166534]">
                      EU
                    </span>
                  )}
                </div>
                <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#EF4444] text-[11px] font-black text-white shadow-lg">
                  ★
                </span>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#BBF7D0]">
                  Seu avatar
                </p>
                <p className="text-sm font-semibold text-white">
                  Pronto para a próxima missão!
                </p>
              </div>
            </div>
            <div className="rounded-full border border-[#FDE047] bg-[#FEF08A] px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-[#0B2240] shadow-[0_4px_0_#CA8A04]">
              Nivel {level}
            </div>
          </div>
        </div>
      ) : roundType === "matching" ? (
        <QuizLigarPalavras
          categoryId={
            roundQuestions[0]?.categoryId ?? currentActivityCategoryId ?? ""
          }
          onFinish={handleMatchingFinish}
          lives={lives}
          onWrongAttempt={handleMatchingWrongAttempt}
        />
      ) : currentQ ? (
        <div className="bg-gradient-to-br from-[#F8FBFF] via-[#F4F9FF] to-[#EAF3FF] border border-[#123A5E] rounded-[20px] p-6 space-y-5 shadow-[0_8px_24px_rgba(18,58,94,0.12)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 border border-[#123A5E] bg-gradient-to-r from-[#EAF5FF] via-[#F7FBFF] to-[#E3F0FF] px-3 py-1.5 rounded-full shadow-[0_4px_10px_rgba(18,58,94,0.12)]">
              <span className="text-[11px]">🎮</span>
              <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[#123A5E]">
                {roundType === "preencha"
                  ? "Missão"
                  : (currentQ as any).quiz_categories?.name || "Categoria"}
              </span>
            </span>
            <div className="flex items-center gap-3">
              {hasAnyAvatar && (
                <button
                  onClick={useHelp}
                  disabled={!canUseHelp}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                    canUseHelp
                      ? "bg-accent/20 text-accent hover:bg-accent/30 active:scale-95"
                      : "bg-muted text-muted-foreground opacity-50 cursor-not-allowed"
                  }`}
                  title={
                    !canUseHelp && helpsUsed >= currentMaxHelps
                      ? "Ajudas esgotadas nesta rodada"
                      : "Pedir ajuda ao animal"
                  }
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {currentMaxHelps - helpsUsed}/{currentMaxHelps}
                </button>
              )}
              <span className="text-xs font-medium text-muted-foreground">
                {totalInActivity - roundQuestions.length + 1}/{totalInActivity}
              </span>
            </div>
          </div>

          <p className="text-base font-medium text-foreground leading-relaxed">
            {roundType === "preencha" ? currentQ.enunciado : currentQ.question}
          </p>

          <div className="space-y-3">
            {["A", "B", "C", "D"].map((displayLetter) => {
              const sourceLetter = shuffledOptionMap[displayLetter];
              const optionText =
                roundType === "preencha"
                  ? currentQ[`opcao_${sourceLetter.toLowerCase()}`]
                  : currentQ[`option_${sourceLetter.toLowerCase()}`];

              if (!optionText) return null;

              const isEliminated = eliminatedOptions.includes(sourceLetter);
              const isAnimating = helpAnimation?.letter === sourceLetter;
              const isSelected = selectedAnswer === sourceLetter;
              const isCorrectAnswer = isCurrentCorrect === true && isSelected;
              const isWrongSelection = isCurrentCorrect === false && isSelected;
              const isTheRightAnswer =
                answered && correctAnswerLetter === sourceLetter;

              let bgClass = "bg-muted hover:bg-muted/80";
              if (isEliminated) {
                bgClass = "bg-muted/30 border-dashed opacity-30";
              } else if (answered) {
                if (isCorrectAnswer)
                  bgClass = "bg-green-500/20 border-green-500";
                else if (isWrongSelection)
                  bgClass = "bg-red-500/20 border-red-500";
              } else if (isSelected) {
                bgClass = "bg-primary/10 border-primary";
              }

              return (
                <button
                  key={displayLetter}
                  ref={(el) => {
                    optionRefs.current[displayLetter] = el;
                  }}
                  onClick={() => handleAnswer(sourceLetter)}
                  disabled={
                    answered || isEliminated || lives <= 0 || isSubmittingAnswer
                  }
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-all duration-200 text-sm shadow-[0_6px_0_rgba(18,58,94,0.16),0_10px_20px_rgba(18,58,94,0.10)] hover:-translate-y-1 hover:shadow-[0_10px_0_rgba(18,58,94,0.22),0_18px_28px_rgba(18,58,94,0.15)] ${bgClass} ${
                    answered || isEliminated
                      ? "cursor-default"
                      : "active:scale-[0.98]"
                  } ${isAnimating ? "relative overflow-hidden" : ""}`}
                >
                  <span
                    className={`font-semibold mr-2 ${isEliminated ? "line-through" : ""}`}
                  >
                    {displayLetter}.
                  </span>
                  <span className={isEliminated ? "line-through" : ""}>
                    {optionText}
                  </span>
                  {answered &&
                    (isCorrectAnswer || isTheRightAnswer) &&
                    !isEliminated && (
                      <CheckCircle className="inline w-4 h-4 ml-2 text-green-600" />
                    )}
                  {answered && isWrongSelection && !isEliminated && (
                    <XCircle className="inline w-4 h-4 ml-2 text-red-600" />
                  )}
                  {isEliminated && (
                    <span className="ml-2 text-xs">✗ eliminada</span>
                  )}
                </button>
              );
            })}
          </div>

          {answered && !isSubmittingAnswer && (
            <button
              onClick={() => nextQuestion()}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97]"
            >
              {roundQuestions.length > 1 || !isCurrentCorrect
                ? "Próxima pergunta"
                : "Finalizar rodada"}
            </button>
          )}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white border border-[#FFC83D] rounded-[20px] p-5 flex items-start gap-3 shadow-[0_8px_24px_rgba(255,200,61,0.12)]">
          <div className="w-10 h-10 rounded-full bg-[#FFF4CC] flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-[#FFC83D]" fill="currentColor" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#697386] mb-0.5">
              Sequência de dias
            </p>
            <p className="text-2xl font-extrabold text-[#27324A] tabular-nums leading-none">
              {dayStreak}
            </p>
          </div>
        </div>
        <div className="bg-white border border-[#FFC83D] rounded-[20px] p-5 flex items-start gap-3 shadow-[0_8px_24px_rgba(255,200,61,0.12)]">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${todayComplete ? "bg-[#E9EEFF]" : "bg-[#F7F9FF]"}`}
          >
            <CheckCircle
              className={`w-5 h-5 ${todayComplete ? "text-[#4F6BFF]" : "text-[#A9B4CC]"}`}
            />
          </div>
          <div>
            <p className="text-xs font-medium text-[#697386] mb-0.5">
              Lições de hoje
            </p>
            <p className="text-2xl font-extrabold text-[#27324A] tabular-nums leading-none">
              {Math.min(todayAnswers, 6)}/6
            </p>
            <p
              className={`text-[11px] mt-1 font-semibold ${todayComplete ? "text-[#4F6BFF]" : "text-[#697386]"}`}
            >
              {todayComplete ? "✓ Completo!" : "Continue respondendo"}
            </p>
          </div>
        </div>
      </div>

      {helpAnimation && (
        <QuizHelpAnimation
          animationStyle={helpAnimation.style}
          avatarImageUrl={helpAnimation.imageUrl}
          targetRef={optionRefs.current[helpAnimation.letter] || null}
          onComplete={onHelpAnimationComplete}
        />
      )}

      {showAvatarPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-card rounded-2xl p-6 max-w-sm w-full mx-4 space-y-4 animate-in zoom-in-95 duration-200 relative">
            <button
              onClick={() => setShowAvatarPicker(false)}
              className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-display font-bold text-foreground text-center">
              Escolha seu ajudante
            </h3>
            <p className="text-xs text-muted-foreground text-center">
              Qual avatar vai te ajudar?
            </p>
            <div className="grid grid-cols-3 gap-3">
              {earnedAvatars.map((ea: any) => (
                <button
                  key={ea.id}
                  onClick={() => triggerHelpWithAvatar(ea)}
                  className="flex flex-col items-center gap-2 p-3 rounded-xl border border-border hover:border-accent hover:bg-accent/10 transition-all active:scale-95"
                >
                  {ea.avatars?.image_url ? (
                    <img
                      src={ea.avatars.image_url}
                      alt={ea.avatars.name}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                      <Star className="w-5 h-5 text-primary" />
                    </div>
                  )}
                  <span className="text-[11px] font-medium text-foreground truncate w-full text-center">
                    {ea.avatars?.name || "Avatar"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showBuyLivesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-card rounded-3xl p-8 max-w-sm w-full mx-4 text-center space-y-4 animate-in zoom-in-95 duration-300 relative">
            <Heart
              className="w-12 h-12 text-red-500 mx-auto"
              fill="currentColor"
              stroke="none"
            />
            <h3 className="text-xl font-display font-bold text-foreground">
              Suas vidas acabaram!
            </h3>
            <p className="text-sm text-muted-foreground">
              Compre mais uma vida para continuar de onde parou, ou saia da
              atividade e aguarde a recarga natural.
            </p>

            <div className="flex items-center justify-center gap-2 bg-yellow-500/10 text-yellow-600 px-3 py-2 rounded-full w-fit mx-auto">
              <Coins className="w-4 h-4" />
              <span className="font-semibold">{coins}</span>
            </div>

            <div className="space-y-3">
              <button
                onClick={buyLife}
                disabled={coins < LIFE_COST}
                className={`w-full py-3 rounded-xl font-semibold text-sm transition-all active:scale-[0.97] ${
                  coins >= LIFE_COST
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
              >
                Comprar 1 vida ({LIFE_COST} 🪙)
              </button>
              <button
                onClick={quitRound}
                className="w-full py-3 rounded-xl bg-muted text-foreground font-semibold text-sm hover:bg-muted/80 transition-all active:scale-[0.97]"
              >
                Sair da atividade
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const StatsContent = () => (
    <>
      {userAnswers.length > 0 ? (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-gradient-to-br from-[#F7FBFF] to-[#EEF6FF] border border-[#1E3A5F] rounded-[24px] p-6 shadow-[0_12px_35px_rgba(30,58,95,0.16)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[17px] font-black text-[#142B45]">
                  Acertos totais
                </h3>
                <p className="text-xs text-[#4F637E] mt-1">
                  Seu desempenho está brilhando!
                </p>
              </div>
              <div className="rounded-full bg-[#EAF4FF] border border-[#C7DDF7] px-3 py-1.5">
                <span className="text-[11px] font-black text-[#1E3A5F]">
                  Meta em alta
                </span>
              </div>
            </div>
            <div className="flex items-center justify-center">
              <div className="relative w-36 h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Acertos", value: totalCorrect },
                        { name: "Erros", value: totalAnswered - totalCorrect },
                      ]}
                      dataKey="value"
                      innerRadius={44}
                      outerRadius={68}
                      startAngle={90}
                      endAngle={-270}
                      stroke="none"
                    >
                      <Cell fill="#FFB800" />
                      <Cell fill="#1E3A5F" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[26px] font-black text-[#142B45] leading-none">
                    {overallPct}%
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#5D7188] mt-1">
                    acertos
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 rounded-2xl bg-white/80 border border-[#C7DDF7] px-4 py-3 flex items-center justify-center gap-2">
              <div className="flex-1 text-center">
                <p className="text-[13px] font-black text-[#142B45]">
                  {totalCorrect} de {totalAnswered} perguntas
                </p>
                <p className="text-[12px] font-extrabold text-[#1E3A5F] mt-1">
                  Continue assim e surpreenda seu próprio recorde!
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF4CC] border border-[#FFD98A] shadow-sm">
                <Trophy className="h-5 w-5 text-[#FFB800]" />
              </div>
            </div>
          </div>

          {categoryStats.length > 0 && (
            <div className="bg-gradient-to-br from-[#F7FBFF] to-[#EEF6FF] border border-[#1E3A5F] rounded-[24px] p-6 shadow-[0_12px_35px_rgba(30,58,95,0.16)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-[17px] font-black text-[#142B45] flex items-center gap-2">
                    🎯 Acertos por categoria
                  </h3>
                  <p className="text-xs text-[#4F637E] mt-1">
                    Veja onde sua missão está brilhando mais!
                  </p>
                </div>
                <div className="rounded-full bg-[#EAF4FF] border border-[#C7DDF7] px-3 py-1.5">
                  <span className="text-[11px] font-black text-[#1E3A5F]">
                    Nível de foco
                  </span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={categoryStats} layout="vertical" barGap={8}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#DDEBFA"
                    vertical={false}
                  />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "#5D7188" }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#142B45", fontWeight: 700 }}
                    width={100}
                  />
                  <Tooltip formatter={(v: number) => `${v}%`} />
                  <Bar dataKey="pct" radius={[0, 8, 8, 0]}>
                    {categoryStats.map((entry: any, index: number) => {
                      const value = Number(entry?.pct ?? 0);
                      let fill = "#EF4444";
                      if (value >= 80) fill = "#2563EB";
                      else if (value >= 60) fill = "#FACC15";
                      else if (value >= 30) fill = "#22C55E";
                      return (
                        <Cell key={`${entry.name}-${index}`} fill={fill} />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 flex items-center justify-center gap-3 text-[10px] font-bold text-[#5D7188] flex-wrap">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
                  0–29%
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
                  30–59%
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FACC15]" />
                  60–79%
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                  80–100%
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-[24px] border border-dashed border-[#C7DDF7] bg-white/70 p-8 text-center text-sm font-medium text-[#4F637E]">
          Ainda não há respostas suficientes para montar suas estatísticas.
        </div>
      )}
    </>
  );

  const AchievementsContent = () => (
    <div className="bg-gradient-to-br from-[#F7FBFF] to-[#EEF6FF] border border-[#1E3A5F] rounded-[24px] p-6 shadow-[0_12px_35px_rgba(30,58,95,0.16)]">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#1E3A5F] flex items-center justify-center shadow-md">
            <Target className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-[17px] font-black text-[#142B45]">
              Conquistas
            </h3>
            <p className="text-xs text-[#4F637E]">
              Seu progresso estudando com estilo
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 rounded-full bg-[#EAF4FF] px-3 py-1.5 border border-[#C7DDF7]">
          <BookOpen className="w-4 h-4 text-[#1E3A5F]" />
          <span className="text-[11px] font-bold text-[#1E3A5F]">
            Estudo + diversão
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {achievements.map((ach) => {
          const progressPct = Math.round(
            (ach.currentProgress / ach.target) * 100,
          );
          return (
            <div
              key={ach.id}
              className={`p-4 rounded-2xl border shadow-sm ${ach.isUnlocked ? "bg-[#FFF8D9] border-[#FFC83D]" : "bg-white border-[#C7DDF7]"}`}
            >
              <div className="flex justify-between items-start gap-3 mb-2">
                <div className="flex items-start gap-3 flex-1">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${ach.isUnlocked ? "bg-[#FFC83D]" : "bg-[#1E3A5F]"}`}
                  >
                    {ach.isUnlocked ? (
                      <Trophy className="w-5 h-5 text-white" />
                    ) : (
                      <BookOpen className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <div>
                    <h4
                      className={`text-[15px] font-black ${ach.isUnlocked ? "text-[#B8860B]" : "text-[#142B45]"}`}
                    >
                      {ach.title} {ach.isUnlocked && "✓"}
                    </h4>
                    <p className="text-xs text-[#5D7188] mt-0.5">
                      {ach.description}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="block text-[11px] font-bold text-[#B8860B]">
                    +{ach.rewardCoins} 🪙
                  </span>
                  <span className="block text-[11px] font-bold text-[#1E3A5F] mt-1">
                    +{ach.rewardXp} XP
                  </span>
                </div>
              </div>

              <div className="w-full bg-[#EAF4FF] rounded-full h-2.5 mt-3 overflow-hidden border border-[#D7E9FB]">
                <div
                  className={`h-2.5 rounded-full transition-all duration-500 ${ach.isUnlocked ? "bg-[#FFC83D]" : "bg-[#1E3A5F]"}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-[10px] text-right mt-1 text-[#5D7188] font-semibold">
                {ach.currentProgress} / {ach.target}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );

  const RoundResultModal = () =>
    showRoundResult ? (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="bg-card rounded-3xl p-8 max-w-sm w-full mx-4 text-center space-y-6 animate-in zoom-in-95 duration-300">
          <div className="flex justify-center">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
              <Trophy className="w-10 h-10 text-primary" />
            </div>
          </div>

          <div>
            <h3 className="text-2xl font-display font-bold text-foreground">
              Rodada finalizada!
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              Confira seu resultado
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-500/10 rounded-2xl p-4">
              <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-green-600">
                {showRoundResult.correct}
              </p>
              <p className="text-xs text-muted-foreground">Acertos</p>
            </div>
            <div className="bg-red-500/10 rounded-2xl p-4">
              <XCircle className="w-6 h-6 text-red-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-red-600">
                {showRoundResult.wrong}
              </p>
              <p className="text-xs text-muted-foreground">Erros</p>
            </div>
            <div className="bg-yellow-500/10 rounded-2xl p-4">
              <Coins className="w-6 h-6 text-yellow-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-yellow-600">
                +{showRoundResult.coins}
              </p>
              <p className="text-xs text-muted-foreground">Moedas</p>
            </div>
            <div className="bg-blue-500/10 rounded-2xl p-4">
              <Sparkles className="w-6 h-6 text-blue-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-blue-600">
                +{showRoundResult.xp}
              </p>
              <p className="text-xs text-muted-foreground">XP</p>
            </div>
          </div>

          <button
            onClick={() => setShowRoundResult(null)}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97]"
          >
            Continuar
          </button>
        </div>
      </div>
    ) : null;

  const CelebrationModal = () =>
    showCelebration ? (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="bg-card rounded-3xl p-8 max-w-sm w-full mx-4 text-center space-y-4 animate-in zoom-in-95 duration-300 relative">
          <button
            onClick={() => setShowCelebration(null)}
            className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
          >
            <X className="w-5 h-5" />
          </button>
          <Sparkles className="w-12 h-12 text-accent mx-auto" />
          <h3 className="text-xl font-display font-bold text-foreground">
            Novo Avatar!
          </h3>
          {showCelebration.image_url ? (
            <img
              src={showCelebration.image_url}
              alt={showCelebration.name}
              className="w-24 h-24 mx-auto rounded-full object-cover"
            />
          ) : (
            <div className="w-24 h-24 mx-auto rounded-full bg-accent/20 flex items-center justify-center">
              <Star className="w-10 h-10 text-accent fill-accent" />
            </div>
          )}
          <p className="text-lg font-semibold text-foreground">
            {showCelebration.name}
          </p>
          <p className="text-sm text-muted-foreground">
            Parabéns! Você desbloqueou um novo avatar!
          </p>
          <button
            onClick={() => setShowCelebration(null)}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97]"
          >
            Incrível!
          </button>
        </div>
      </div>
    ) : null;

  const LojinhaContent = () => (
    <div className="mt-4">
      <AvatarShop />
    </div>
  );

  return (
    <div className="space-y-6" data-tour="game-section">
      {HeaderStatus()}
      {SectionTabs()}

      {activeSection === "trilha" && TrailContent()}
      {activeSection === "estatisticas" && StatsContent()}
      {activeSection === "conquistas" && AchievementsContent()}
      {activeSection === "lojinha" && LojinhaContent()}

      {RoundResultModal()}
      {CelebrationModal()}
    </div>
  );
};

export default GameTab;
