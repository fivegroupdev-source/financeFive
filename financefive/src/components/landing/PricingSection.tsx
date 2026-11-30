import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Check, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

const plans = [
  {
    name: "Individual",
    price: "R$ 25,90",
    period: "/mês",
    subPrice: "R$ 252,90 por ano",
    desc: "Plano anual · Gestão completa + Investimentos + Game (sem dependentes).",
    features: [
      "Cadastro de receitas e gastos",
      "Gráficos mensais",
      "Módulo de Investimentos completo",
      "Gamificação — Quiz diário",
      "Dados reais (B3, Bacen, Selic)",
      "Renda Fixa e Variável",
      "1 perfil adulto",
    ],
    cta: "Assinar Individual",
    highlighted: false,
    emoji: "⭐",
  },
  {
    name: "Família",
    price: "R$ 44,90",
    period: "/mês",
    subPrice: "R$ 538,80 por ano",
    desc: "Plano anual · Tudo do Individual + até 3 Dependentes + Visão de tutor.",
    features: [
      "Tudo do Individual",
      "Até 3 dependentes menores",
      "Visão de responsável em tempo real",
      "Monitoramento de aprendizado",
      "Relatórios familiares",
    ],
    cta: "🚀 Assinar Família",
    highlighted: true,
    emoji: "👨‍👩‍👧‍👦",
  },
];

const PricingSection = () => {
  const { ref, isVisible } = useScrollReveal();

  return (
    <section ref={ref} id="pricing" className="py-24 md:py-32 bg-background">
      <div className="container">
        <div
          className={`text-center max-w-2xl mx-auto mb-6 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-secondary mb-4">
            Planos
          </p>
          <h2
            className="text-3xl md:text-4xl lg:text-[2.75rem] font-display font-bold text-foreground mb-5"
            style={{ lineHeight: "1.15" }}
          >
            💎 Planos e Assinaturas
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Escolha o plano ideal para sua família.
          </p>
        </div>

        {/* Promo banner: 30 dias grátis em qualquer plano, igual à tela de
            cadastro — antes dizia "todos os planos R$ 0,00 nos primeiros 60
            dias", uma promessa que não existe em lugar nenhum do checkout. */}
        <div
          className={`flex items-center justify-center gap-2.5 mb-14 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
          style={{ transitionDelay: "100ms" }}
        >
          <div className="flex items-center gap-2 bg-accent/15 border border-accent/25 rounded-full px-5 py-2.5 animate-[pulse-glow_3s_ease-in-out_infinite]">
            <Sparkles className="w-4 h-4 text-accent" />
            <span className="text-sm font-bold text-foreground">
              🎉 30 dias grátis em qualquer plano — sem cartão de crédito
            </span>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 lg:gap-8 max-w-3xl mx-auto items-start">
          {plans.map((plan, i) => (
            <div
              key={plan.name}
              className={`relative rounded-3xl p-8 lg:p-10 transition-all duration-500 hover:-translate-y-2 ${
                plan.highlighted
                  ? "bg-primary text-primary-foreground border-2 border-primary shadow-2xl shadow-primary/25 md:-mt-4 md:mb-4"
                  : "bg-card text-card-foreground border-2 border-border/50 hover:border-primary/25 hover:shadow-xl hover:shadow-primary/[0.06]"
              } ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}
              style={{ transitionDelay: `${200 + i * 100}ms` }}
            >
              {plan.highlighted && (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-accent text-accent-foreground text-xs font-bold px-5 py-1.5 rounded-full shadow-lg shadow-accent/25">
                  ⭐ Mais popular
                </span>
              )}

              <div className="text-3xl mb-3">{plan.emoji}</div>
              <h3 className="text-xl font-display font-bold mb-2">
                {plan.name}
              </h3>
              <p
                className={`text-sm mb-8 ${plan.highlighted ? "text-primary-foreground/65" : "text-muted-foreground"}`}
              >
                {plan.desc}
              </p>

              <div className="mb-8">
                <span className="text-4xl font-display font-bold tabular-nums">
                  {plan.price}
                </span>
                <span
                  className={`text-sm ml-1 ${plan.highlighted ? "text-primary-foreground/50" : "text-muted-foreground"}`}
                >
                  {plan.period}
                </span>
                {plan.subPrice && (
                  <p
                    className={`text-sm mt-1 ${plan.highlighted ? "text-primary-foreground/50" : "text-muted-foreground"}`}
                  >
                    {plan.subPrice}
                  </p>
                )}
              </div>

              <ul className="space-y-3 mb-10">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm">
                    <Check
                      className={`w-4 h-4 mt-0.5 flex-shrink-0 ${plan.highlighted ? "text-accent" : "text-secondary"}`}
                    />
                    <span
                      className={
                        plan.highlighted ? "text-primary-foreground/85" : ""
                      }
                    >
                      {f}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                to={`/signup?plan=${plan.name === "Família" ? "familia" : "individual"}`}
                className={`block w-full py-3.5 rounded-full font-display font-bold text-sm text-center transition-all duration-200 active:scale-[0.96] ${
                  plan.highlighted
                    ? "bg-accent text-accent-foreground hover:brightness-110 shadow-lg shadow-accent/30"
                    : "bg-primary text-primary-foreground hover:bg-primary/90"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PricingSection;
