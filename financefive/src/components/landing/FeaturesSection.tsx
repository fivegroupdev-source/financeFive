import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Users, BarChart3, Trophy, ShieldCheck } from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Conexão Familiar",
    desc: "Responsáveis podem monitorar até 3 dependentes em tempo real com visão completa de aprendizado e finanças.",
    emoji: "👨‍👩‍👧‍👦",
  },
  {
    icon: BarChart3,
    title: "Dados Reais",
    desc: "Integração direta com APIs da B3 e Banco Central para cotações de Ações, Dólar, IPCA e Selic.",
    emoji: "📊",
  },
  {
    icon: Trophy,
    title: "Gamificação — The Game",
    desc: "Aprenda investindo. Acerte perguntas no Quiz, ganhe 5 pontos e evolua seu avatar de falcão.",
    emoji: "🏆",
  },
  {
    icon: ShieldCheck,
    title: "Segurança Máxima",
    desc: "Plataforma adequada à LGPD com total privacidade dos dados sensíveis e ícone de olho para ocultar valores.",
    emoji: "🔒",
  },
];

const FeaturesSection = () => {
  const { ref, isVisible } = useScrollReveal();

  return (
    <section ref={ref} id="features" className="py-24 md:py-32 bg-cyan-surface">
      <div className="container">
        <div
          className={`text-center max-w-2xl mx-auto mb-16 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-secondary mb-4">Diferenciais</p>
          <h2 className="text-3xl md:text-4xl lg:text-[2.75rem] font-display font-bold text-foreground mb-5" style={{ lineHeight: '1.15' }}>
            ⚡ Funcionalidades de Elite
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Tudo que você precisa para educar financeiramente sua família com dados reais e segurança.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-5 lg:gap-6">
          {features.map((f, i) => (
            <div
              key={f.title}
              className={`group relative bg-card rounded-3xl p-8 lg:p-10 shadow-sm hover:shadow-xl hover:shadow-primary/[0.08] border border-border/50 hover:border-primary/25 transition-all duration-500 hover:-translate-y-1 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: `${150 + i * 100}ms` }}
            >
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/15 group-hover:scale-110 transition-all duration-300 mb-5">
                <f.icon className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-lg font-display font-bold text-foreground mb-3">{f.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
