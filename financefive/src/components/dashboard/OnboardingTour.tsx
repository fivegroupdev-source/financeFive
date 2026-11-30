import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import owlImg from "@/assets/onboarding-owl.png";
import tigressImg from "@/assets/onboarding-tigress.png";
import hawkImg from "@/assets/onboarding-hawk.png";

const CHARACTERS = [
  { id: "july", name: "July", role: "a coruja suindara", img: owlImg },
  { id: "thalia", name: "Thalia", role: "a tigresa", img: tigressImg },
  { id: "timoon", name: "Timoon", role: "o gavião", img: hawkImg },
];

interface TourStep {
  tab?: string;
  selector?: string;
  title: string;
  text: string;
  position?: "top" | "bottom" | "left" | "right";
}

const TOUR_STEPS: TourStep[] = [
  // Nav: Home button
  {
    tab: "home",
    selector: "[data-tour='nav-home']",
    title: "Botão Início",
    text: "Este é o botão de Início. Clique nele sempre que quiser voltar ao resumo geral das suas finanças!",
  },
  // Home tab content
  {
    tab: "home",
    selector: "[data-tour='home-summary-month']",
    title: "Resumo Mensal",
    text: "Aqui você acompanha suas receitas, despesas e saldo do mês atual. Tudo atualizado em tempo real!",
  },
  {
    tab: "home",
    selector: "[data-tour='home-summary-year']",
    title: "Resumo Anual",
    text: "E aqui você tem a visão acumulada do ano inteiro. Ótimo para acompanhar sua evolução!",
  },
  {
    tab: "home",
    selector: "[data-tour='home-market']",
    title: "Cotações do Mercado",
    text: "Fique por dentro dos principais indicadores financeiros: Selic, CDI, Dólar, Bitcoin e muito mais!",
  },
  // Nav: Finance button
  {
    tab: "finance",
    selector: "[data-tour='nav-finance']",
    title: "Botão Finanças",
    text: "Aqui é onde você gerencia suas finanças pessoais. Registre receitas, despesas e acompanhe seus gastos!",
  },
  // Finance tab content
  {
    tab: "finance",
    selector: "[data-tour='finance-form']",
    title: "Registrar Transações",
    text: "Aqui você registra suas receitas e despesas. Categorize cada lançamento para ter um controle detalhado!",
  },
  {
    tab: "finance",
    selector: "[data-tour='finance-charts']",
    title: "Gráficos Financeiros",
    text: "Visualize para onde seu dinheiro está indo com gráficos interativos de despesas por categoria!",
  },
  // Nav: Investments button
  {
    tab: "investments",
    selector: "[data-tour='nav-investments']",
    title: "Botão Investimentos",
    text: "Nesta seção você acompanha e gerencia todos os seus investimentos em renda fixa, ações e opções!",
  },
  // Investments tab content
  {
    tab: "investments",
    selector: "[data-tour='investments-section']",
    title: "Investimentos",
    text: "Gerencie seus investimentos em renda fixa, ações e opções. Tudo em um só lugar!",
  },
  // Nav: Independence button
  {
    tab: "independence",
    selector: "[data-tour='nav-independence']",
    title: "Botão Independência Financeira",
    text: "Aqui você define e acompanha suas metas rumo à independência financeira. Cada passo conta!",
  },
  // Independence tab content
  {
    tab: "independence",
    selector: "[data-tour='independence-section']",
    title: "Independência Financeira",
    text: "Defina suas metas e acompanhe o progresso rumo à sua independência financeira. Cada passo conta!",
  },
  // Nav: Game button
  {
    tab: "game",
    selector: "[data-tour='nav-game']",
    title: "Botão Game",
    text: "Hora da diversão! Teste seus conhecimentos financeiros, ganhe pontos e conquiste avatares!",
  },
  // Game tab content
  {
    tab: "game",
    selector: "[data-tour='game-section']",
    title: "Quiz & Gamificação",
    text: "Teste seus conhecimentos financeiros, ganhe pontos, conquiste avatares e suba no ranking! Aprender nunca foi tão divertido!",
  },
  // Nav: Profile button
  {
    tab: "profile",
    selector: "[data-tour='nav-profile']",
    title: "Botão Perfil",
    text: "Acesse seu perfil para personalizar avatar, gerenciar plano e configurar suas preferências!",
  },
  // Profile tab content
  {
    tab: "profile",
    selector: "[data-tour='profile-section']",
    title: "Seu Perfil",
    text: "Personalize seu perfil, escolha seu avatar, gerencie seu plano e muito mais. Essa é a sua base!",
  },
  // Nav eye
  {
    selector: "[data-tour='nav-eye']",
    title: "Privacidade",
    text: "Use este botão para ocultar ou mostrar seus valores financeiros. Perfeito para quando alguém está por perto!",
  },
];

interface OnboardingTourProps {
  onNavigate: (tab: string) => void;
  activeTab: string;
}

const OnboardingTour = ({ onNavigate, activeTab }: OnboardingTourProps) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [phase, setPhase] = useState<"welcome" | "tour" | "done">("welcome");
  const [selectedChar, setSelectedChar] = useState(CHARACTERS[0]);
  const [stepIndex, setStepIndex] = useState(0);
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const completeMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({ onboarding_completed: true } as any)
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile-onboarding"] });
    },
  });

  const finishTour = useCallback(() => {
    setPhase("done");
    completeMutation.mutate();
  }, [completeMutation]);

  const currentStep = TOUR_STEPS[stepIndex];

  // Navigate to the correct tab for the current step
  useEffect(() => {
    if (phase !== "tour" || !currentStep?.tab) return;
    if (currentStep.tab !== activeTab) {
      onNavigate(currentStep.tab);
    }
  }, [phase, stepIndex, currentStep, activeTab, onNavigate]);

  // Highlight the target element
  useEffect(() => {
    if (phase !== "tour" || !currentStep?.selector) {
      setHighlightRect(null);
      return;
    }

    const findAndHighlight = () => {
      const el = document.querySelector(currentStep.selector!);
      if (el) {
        const rect = el.getBoundingClientRect();
        setHighlightRect(rect);
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        setHighlightRect(null);
      }
    };

    // Small delay to let tab render
    const timer = setTimeout(findAndHighlight, 400);
    return () => clearTimeout(timer);
  }, [phase, stepIndex, currentStep, activeTab]);

  const nextStep = () => {
    if (stepIndex < TOUR_STEPS.length - 1) {
      setStepIndex(stepIndex + 1);
    } else {
      finishTour();
    }
  };

  const prevStep = () => {
    if (stepIndex > 0) setStepIndex(stepIndex - 1);
  };

  if (phase === "done") return null;

  // ─── Welcome Screen ────────────────────────
  if (phase === "welcome") {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/90 backdrop-blur-md">
        <div className="relative max-w-lg w-full mx-4 rounded-2xl border border-border bg-card p-8 shadow-2xl animate-scale-in space-y-6">
          {/* Circuit pattern overlay */}
          <div className="absolute inset-0 rounded-2xl opacity-5 pointer-events-none"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" }} />

          <h2 className="text-xl font-display font-bold text-foreground text-center">Escolha seu guia!</h2>
          <div className="grid grid-cols-3 gap-3">
            {CHARACTERS.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedChar(c)}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                  selectedChar.id === c.id
                    ? "border-primary bg-primary/10 scale-105"
                    : "border-border hover:border-primary/40"
                }`}
              >
                <img src={c.img} alt={c.name} className="w-20 h-20 object-contain" />
                <span className="text-sm font-semibold text-foreground">{c.name}</span>
                <span className="text-xs text-muted-foreground capitalize">{c.role}</span>
              </button>
            ))}
          </div>

          {/* Speech bubble */}
          <div className="bg-muted rounded-xl p-4 relative">
            <div className="absolute -top-2 left-8 w-4 h-4 bg-muted rotate-45" />
            <p className="text-sm text-foreground leading-relaxed">
              Olá, <strong>Recruta</strong>! Eu sou <strong>{selectedChar.name}</strong>, {selectedChar.role}. Antes de começarmos sua jornada rumo à prosperidade, deixe-me te mostrar como funciona!
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={finishTour}
              className="flex-1 py-3 rounded-lg border border-border text-sm text-muted-foreground hover:bg-muted transition-colors"
            >
              Pular Tutorial
            </button>
            <button
              onClick={() => {
                setPhase("tour");
                setStepIndex(0);
              }}
              className="flex-1 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97]"
            >
              Próximo →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Tour Overlay ──────────────────────────
  const padding = 8;
  const getBubblePosition = (): React.CSSProperties => {
    if (!highlightRect) return { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };

    const bubbleW = 340;
    const bubbleH = 200;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Try bottom first
    if (highlightRect.bottom + bubbleH + 20 < vh) {
      return {
        top: highlightRect.bottom + 16,
        left: Math.min(Math.max(16, highlightRect.left), vw - bubbleW - 16),
      };
    }
    // Try top
    if (highlightRect.top - bubbleH - 20 > 0) {
      return {
        top: highlightRect.top - bubbleH - 16,
        left: Math.min(Math.max(16, highlightRect.left), vw - bubbleW - 16),
      };
    }
    // Fallback center
    return { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  };

  return (
    <div ref={overlayRef} className="fixed inset-0 z-[100]" style={{ pointerEvents: "auto" }}>
      {/* Dark overlay with cutout */}
      <svg className="absolute inset-0 w-full h-full" style={{ pointerEvents: "none" }}>
        <defs>
          <mask id="tour-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {highlightRect && (
              <rect
                x={highlightRect.left - padding}
                y={highlightRect.top - padding}
                width={highlightRect.width + padding * 2}
                height={highlightRect.height + padding * 2}
                rx="12"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" fill="rgba(0,0,0,0.6)" mask="url(#tour-mask)" />
      </svg>

      {/* Glow border around highlighted element */}
      {highlightRect && (
        <div
          className="absolute rounded-xl pointer-events-none animate-pulse"
          style={{
            top: highlightRect.top - padding,
            left: highlightRect.left - padding,
            width: highlightRect.width + padding * 2,
            height: highlightRect.height + padding * 2,
            boxShadow: "0 0 0 3px hsl(var(--primary)), 0 0 20px hsl(var(--primary) / 0.4)",
          }}
        />
      )}

      {/* Speech bubble with character */}
      <div
        className="absolute w-[340px] max-w-[calc(100vw-32px)] animate-fade-in"
        style={{
          ...getBubblePosition(),
          pointerEvents: "auto",
        }}
      >
        <div className="bg-card border border-border rounded-2xl shadow-2xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <img
              src={selectedChar.img}
              alt={selectedChar.name}
              className="w-14 h-14 object-contain shrink-0"
            />
            <div className="flex-1 min-w-0">
              <h3 className="font-display font-bold text-foreground text-sm">{currentStep.title}</h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{currentStep.text}</p>
            </div>
          </div>

          {/* Progress */}
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIndex ? "w-6 bg-primary" : i < stepIndex ? "w-3 bg-primary/40" : "w-3 bg-border"
                }`}
              />
            ))}
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              onClick={finishTour}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Pular
            </button>
            <div className="flex gap-2">
              {stepIndex > 0 && (
                <button
                  onClick={prevStep}
                  className="px-4 py-2 rounded-lg border border-border text-xs font-medium hover:bg-muted transition-colors"
                >
                  ← Voltar
                </button>
              )}
              <button
                onClick={nextStep}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-all active:scale-[0.97]"
              >
                {stepIndex === TOUR_STEPS.length - 1 ? "Concluir! 🎉" : "Próximo →"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingTour;
