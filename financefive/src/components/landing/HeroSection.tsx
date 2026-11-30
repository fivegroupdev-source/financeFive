import { Link } from "react-router-dom";
import logoImg from "@/assets/financefive.jpg";
import mascotsTrio from "@/assets/mascots-trio.png";
import { Shield, LogIn, UserPlus, ChevronDown, Star } from "lucide-react";

const HeroSection = () => (
  <section className="relative bg-hero-gradient overflow-hidden min-h-screen flex flex-col">
    {/* Nav */}
    <nav className="relative z-20 container flex items-center justify-between py-5 gap-4">
      <Link to="/" className="flex items-center gap-3 group min-w-0">
        <img
          src={logoImg}
          alt="FinanceFive"
          className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl shrink-0 group-hover:animate-[wiggle_0.5s_ease-in-out] drop-shadow-[0_0_6px_hsl(var(--gold)/0.6)] object-contain bg-[#08142d] p-0.5"
          style={{ filter: "brightness(1.12) contrast(1.05) drop-shadow(0 0 4px hsl(45 100% 51% / 0.45))" }}
        />
        <div className="min-w-0 leading-tight">
          <span className="block text-base sm:text-xl font-display font-bold text-primary-foreground tracking-tight truncate">
            FinanceFive
          </span>
          <span className="block text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-primary-foreground/55 truncate">
            A arte de suas finanças começa aqui.
          </span>
        </div>
      </Link>
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-full border-2 border-white/60 text-white text-xs sm:text-sm font-medium hover:bg-white/15 hover:border-white transition-all duration-200 active:scale-[0.96]"
        >
          <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden xs:inline">Entrar</span>
        </Link>
        <Link
          to="/signup"
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-full bg-accent text-accent-foreground text-xs sm:text-sm font-display font-semibold shadow-lg shadow-accent/40 hover:shadow-xl hover:shadow-accent/50 hover:brightness-110 transition-all duration-200 active:scale-[0.96] ring-2 ring-accent/30"
        >
          <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden xs:inline">Criar conta</span>
        </Link>
      </div>
    </nav>

    {/* Animated background shapes */}
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      <div className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-accent/[0.08] blur-3xl animate-float" />
      <div className="absolute bottom-20 -left-20 w-72 h-72 rounded-full bg-secondary/[0.12] blur-3xl animate-float" style={{ animationDelay: "2s" }} />
      <div className="absolute top-1/3 right-1/4 w-40 h-40 rounded-full bg-accent/[0.05] blur-2xl animate-float" style={{ animationDelay: "1s" }} />
      {/* Decorative stars */}
      <Star className="absolute top-[20%] left-[15%] w-4 h-4 text-accent/20 animate-[bounce-gentle_3s_ease-in-out_infinite]" />
      <Star className="absolute top-[30%] right-[20%] w-3 h-3 text-accent/15 animate-[bounce-gentle_4s_ease-in-out_infinite]" style={{ animationDelay: "1s" }} />
      <Star className="absolute bottom-[30%] left-[10%] w-5 h-5 text-accent/10 animate-[bounce-gentle_3.5s_ease-in-out_infinite]" style={{ animationDelay: "0.5s" }} />
    </div>

    {/* Content */}
    <div className="flex-1 flex items-center">
      <div className="container relative z-10 py-12 md:py-20">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left */}
          <div className="space-y-8 animate-fade-up">
            {/* Fun badge */}
            <div className="inline-flex items-center gap-2 bg-accent/15 border border-accent/25 rounded-full px-4 py-2">
              <Star className="w-4 h-4 text-accent fill-accent" />
              <span className="text-sm font-semibold text-accent">30 dias grátis para toda família!</span>
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-[3.5rem] font-display font-bold text-primary-foreground leading-[1.08] tracking-tight">
              O Futuro Financeiro da sua Família começa aqui.
            </h1>

            <p className="text-lg md:text-xl text-primary-foreground/60 max-w-lg leading-relaxed">
              A primeira plataforma que une gestão de investimentos real com educação financeira gamificada para pais e filhos.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                to="/signup"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-accent text-accent-foreground font-display font-bold text-base shadow-xl shadow-accent/30 hover:shadow-2xl hover:shadow-accent/40 hover:brightness-110 transition-all duration-200 active:scale-[0.96] animate-[pulse-glow_3s_ease-in-out_infinite]"
              >
                🚀 Comece agora — 30 dias grátis
              </Link>
              <a
                href="#features"
                className="inline-flex items-center justify-center px-8 py-4 rounded-full border border-primary-foreground/20 text-primary-foreground/80 font-medium hover:bg-primary-foreground/10 transition-all duration-200 active:scale-[0.96]"
              >
                Conhecer recursos
              </a>
            </div>

            <div className="flex items-center gap-2.5 text-primary-foreground/40 text-sm">
              <Shield className="w-4 h-4" />
              <span>Adequado à LGPD · Seus dados protegidos</span>
            </div>
          </div>

          {/* Right — Falcon Investor */}
          <div className="relative flex justify-center animate-slide-left" style={{ animationDelay: "200ms" }}>
            <div className="relative">
              <div className="absolute -inset-10 bg-accent/[0.08] rounded-[3rem] blur-3xl animate-[pulse-glow_4s_ease-in-out_infinite]" />
              <img
                src={mascotsTrio}
                alt="Mascotes FinanceFive"
                className="relative w-full max-w-2xl drop-shadow-2xl animate-float"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    {/* Scroll hint */}
    <div className="relative z-10 pb-8 flex justify-center animate-fade-in" style={{ animationDelay: "800ms" }}>
      <a href="#adaptive" className="text-primary-foreground/30 hover:text-primary-foreground/50 transition-colors">
        <ChevronDown className="w-6 h-6 animate-float" />
      </a>
    </div>
  </section>
);

export default HeroSection;
