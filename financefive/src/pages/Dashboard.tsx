import { useAuth } from "@/contexts/AuthContext";
import {
  LogOut,
  Eye,
  EyeOff,
  Home,
  Receipt,
  TrendingUp,
  Gamepad,
  Bird,
  ShieldCheck,
  Target,
} from "lucide-react";
import { useEffect,useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import logoImg from "@/assets/financefive.jpg";
import BottomNav from "@/components/dashboard/BottomNav";
import HomeTab from "@/components/dashboard/HomeTab";
import FinanceTab from "@/components/dashboard/FinanceTab";
import InvestmentsTab from "@/components/dashboard/InvestmentsTab";
import IndependenceTab from "@/components/dashboard/IndependenceTab";
import GameTab from "@/components/dashboard/GameTab";
import ProfileTab from "@/components/dashboard/ProfileTab";
import OnboardingTour from "@/components/dashboard/OnboardingTour";
import { SubscriptionPaywall } from "@/components/dashboard/SubscriptionPaywall";
import { usePremiumAccess } from "@/hooks/usePremiumAccess";
import { useToast } from "@/hooks/use-toast";

const Dashboard = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showValues, setShowValues] = useState(true);
  // Volta do checkout (Asaas ou Mercado Pago): restaura a aba em que o
  // usuário estava antes de sair pro gateway (gravada em ProfileTab logo
  // antes do redirect), em vez de sempre cair na aba "game".
  const [activeTab, setActiveTab] = useState(
    () => localStorage.getItem("ff_return_tab") || "game",
  );

  // Bloqueio real de acesso: sem trial ativo nem assinatura ativa (ou
  // cancelada mas ainda dentro do período pago), a pessoa só pode ficar na
  // aba "profile" (pra renovar). Antes disso não existia trava nenhuma —
  // só um aviso visual que não impedia o uso. A trava de verdade (a que não
  // dá pra burlar mudando a UI) está no banco, via trigger em cada tabela
  // de uso do produto — isso aqui é só o reflexo na experiência.
  const { isPremium, isLoading: isPremiumLoading } = usePremiumAccess();
  const isBlockedTab = activeTab !== "profile" && !isPremiumLoading && !isPremium;

  // Trata o retorno do checkout (Asaas e Mercado Pago) na URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutStatus = params.get("checkout");

    if (checkoutStatus === "success") {
      toast({
        title: "Pagamento realizado com sucesso! 🎉",
        description: "Sua assinatura foi ativada. Aproveite todos os recursos!",
      });
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (checkoutStatus === "cancel" || checkoutStatus === "cancelled") {
      toast({
        title: "Checkout cancelado",
        description: "Você cancelou o processo de pagamento. Pode tentar novamente quando quiser.",
        variant: "destructive",
      });
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (checkoutStatus === "expired") {
      toast({
        title: "Checkout expirado",
        description: "O link de pagamento expirou. Tente novamente quando quiser.",
        variant: "destructive",
      });
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    // A aba salva só serve pra essa primeira renderização pós-checkout.
    if (localStorage.getItem("ff_return_tab")) {
      localStorage.removeItem("ff_return_tab");
    }
  }, [toast]);

  const { data: isAdmin } = useQuery({
    queryKey: ["is-admin", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin");
      return (data || []).length > 0;
    },
    enabled: !!user,
  });

  // Redirect admin to admin panel
  if (isAdmin) {
    navigate("/admin", { replace: true });
    return null;
  }

  const { data: profile } = useQuery({
    queryKey: ["profile-privacy", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("privacy_accepted, onboarding_completed")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const showOnboarding =
    profile &&
    profile.privacy_accepted &&
    !(profile as any).onboarding_completed;

  const acceptPrivacy = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({
          privacy_accepted: true,
          privacy_accepted_at: new Date().toISOString(),
        })
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile-privacy"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast({ title: "Política de privacidade aceita!" });
    },
  });

  const showPrivacyModal = profile && !profile.privacy_accepted;

  const desktopTabs = [
    { id: "home", label: "Início", icon: Home },
    { id: "finance", label: "Finanças", icon: Receipt },
    { id: "investments", label: "Investimentos", icon: TrendingUp },
    { id: "independence", label: "IF", icon: Target },
    { id: "game", label: "Game", icon: Gamepad },
    { id: "profile", label: "Perfil", icon: Bird },
  ];

  return (
    <div className="min-h-screen bg-background pb-20 sm:pb-0">
      {/* Privacy acceptance modal - blocks usage on first login */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl p-8 max-w-md w-full shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-8 h-8 text-primary" />
              <h2 className="text-xl font-display font-bold text-foreground">
                Política de Privacidade
              </h2>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bem-vindo ao MSavy! Para continuar usando a plataforma, é
              necessário aceitar nossa Política de Privacidade e Termos de Uso,
              em conformidade com a LGPD (Lei Geral de Proteção de Dados).
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Seus dados pessoais e financeiros são protegidos e utilizados
              exclusivamente para o funcionamento do sistema. Você pode
              solicitar a exclusão dos seus dados a qualquer momento.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => signOut()}
                className="flex-1 py-3 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
              >
                Sair
              </button>
              <button
                onClick={() => acceptPrivacy.mutate()}
                disabled={acceptPrivacy.isPending}
                className="flex-1 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97] disabled:opacity-50"
              >
                {acceptPrivacy.isPending
                  ? "Processando..."
                  : "Aceitar e continuar"}
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="bg-[#1E3A5F] text-primary-foreground px-4 py-4 flex items-center justify-between sticky top-0 z-40 shadow-[0_8px_24px_rgba(30,58,95,0.25)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="rounded-2xl border-[4px] border-white/90 bg-gradient-to-br from-[#FFF4CC] via-[#FFD98A] to-[#FFB800] p-1.5 shadow-[0_10px_24px_rgba(0,0,0,0.28)] shrink-0">
            <img
              src={logoImg}
              alt="FinanceFive"
              className="h-14 w-14 rounded-xl object-contain bg-[#08142d]"
            />
          </div>
          <div className="min-w-0">
            <span className="block text-lg sm:text-xl font-display font-bold text-[#EAF4FF] tracking-tight truncate">
              FinanceFive
            </span>
            <span className="block text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#EAF4FF]/80 truncate">
              A arte de suas finanças começa aqui.
            </span>
          </div>
        </div>

        <nav className="hidden sm:flex items-center gap-1">
          {desktopTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              data-tour={`nav-${tab.id}`}
              className={`p-2.5 rounded-xl border transition-all duration-200 shadow-[0_4px_10px_rgba(0,0,0,0.12)] ${
                activeTab === tab.id
                  ? "bg-[#FFF4CC] text-[#1E3A5F] border-[#FFD98A] shadow-[0_6px_14px_rgba(255,184,0,0.25)]"
                  : "bg-[#EAF4FF] text-[#1E3A5F] border-[#C7DDF7] hover:-translate-y-0.5 hover:shadow-[0_6px_14px_rgba(30,58,95,0.16)]"
              }`}
              title={tab.label}
            >
              <tab.icon className="w-5 h-5" />
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            data-tour="nav-eye"
            onClick={() => setShowValues(!showValues)}
            className="p-2 rounded-lg hover:bg-primary-foreground/10 transition-colors"
            title={showValues ? "Ocultar valores" : "Mostrar valores"}
          >
            {showValues ? (
              <Eye className="w-5 h-5" />
            ) : (
              <EyeOff className="w-5 h-5" />
            )}
          </button>
          <button
            onClick={signOut}
            className="p-2 rounded-lg hover:bg-primary-foreground/10 transition-colors"
            title="Sair"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="container py-8">
        {isBlockedTab ? (
          <SubscriptionPaywall onGoToProfile={() => setActiveTab("profile")} />
        ) : (
          <>
            {activeTab === "home" && <HomeTab showValues={showValues} />}
            {activeTab === "finance" && <FinanceTab showValues={showValues} />}
            {activeTab === "investments" && (
              <InvestmentsTab showValues={showValues} />
            )}
            {activeTab === "independence" && (
              <IndependenceTab showValues={showValues} />
            )}
            {activeTab === "game" && <GameTab showValues={showValues} />}
            {activeTab === "profile" && <ProfileTab />}
          </>
        )}
      </main>

      <BottomNav active={activeTab} onNavigate={setActiveTab} />

      {showOnboarding && (
        <OnboardingTour onNavigate={setActiveTab} activeTab={activeTab} />
      )}
    </div>
  );
};

export default Dashboard;