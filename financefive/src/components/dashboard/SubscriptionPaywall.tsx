import { Lock, Sparkles } from "lucide-react";

interface SubscriptionPaywallProps {
  onGoToProfile: () => void;
}

// Tela cheia que substitui o conteúdo normal das abas quando a pessoa não
// tem trial ativo nem assinatura ativa/cancelada-mas-dentro-do-período
// (mesma regra de src/lib/subscriptionStatus.ts). Antes disso não existia
// nenhum bloqueio real — só um aviso (ExpiredTrialBanner, removido) que não
// impedia nada. Substituiu a navegação normal em Dashboard.tsx: sem
// assinatura, a única aba que continua acessível é "Perfil" (pra dar pra
// pessoa renovar ou ver o motivo do bloqueio).
export const SubscriptionPaywall = ({ onGoToProfile }: SubscriptionPaywallProps) => (
  <div className="flex flex-col items-center justify-center text-center py-16 px-4 rounded-2xl border border-border bg-card shadow-sm">
    <div className="rounded-full bg-accent/15 border border-accent/25 p-4 mb-5">
      <Lock className="w-8 h-8 text-accent" />
    </div>
    <h2 className="font-display font-bold text-xl text-foreground flex items-center gap-2">
      <Sparkles className="w-5 h-5 text-accent" /> Assinatura necessária
    </h2>
    <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mt-2">
      Seu período de teste grátis terminou (ou sua assinatura não está mais
      ativa). Pra continuar usando o FinanceFive — jogar, registrar
      investimentos, responder o quiz e tudo mais — é preciso ter uma
      assinatura ativa.
    </p>
    <button
      onClick={onGoToProfile}
      className="mt-6 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-accent text-accent-foreground font-display font-bold text-sm shadow-lg shadow-accent/30 hover:shadow-xl hover:brightness-110 transition-all duration-200 active:scale-[0.97]"
    >
      Ver minha assinatura
    </button>
  </div>
);
