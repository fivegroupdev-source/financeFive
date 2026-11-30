import { useState } from "react";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";

const phases = [
  {
    age: "10–14 anos",
    title: "Aprenda brincando",
    desc: "Desafios, avatares e mascote Minhoca 3D animada. Interface vibrante e lúdica para os primeiros passos financeiros.",
    bg: "bg-accent/10",
    border: "border-accent/30 hover:border-accent/60",
    tag: "bg-accent text-accent-foreground",
    shadow: "hover:shadow-accent/10",
  },
  {
    age: "15–17 anos",
    title: "Domine o mercado",
    desc: "Compare rendimentos com CDI e Selic. Estética tech com gráficos reais e foco em educação avançada.",
    bg: "bg-secondary/10",
    border: "border-secondary/30 hover:border-secondary/60",
    tag: "bg-secondary text-secondary-foreground",
    shadow: "hover:shadow-secondary/10",
  },
  {
    age: "18+ anos",
    title: "Gestão profissional",
    desc: "Dashboards completos de Renda Fixa a Opções. Indicadores de Dólar, Ibovespa, Bitcoin e estratégias PUT/CALL.",
    bg: "bg-primary/10",
    border: "border-primary/30 hover:border-primary/60",
    tag: "bg-primary text-primary-foreground",
    shadow: "hover:shadow-primary/10",
  },
];

const AdaptiveSection = () => {
  const { ref, isVisible } = useScrollReveal();
  const [activePhase, setActivePhase] = useState<0 | 1 | 2>(0);

  return (
    <section ref={ref} id="adaptive" className="py-24 md:py-32 bg-background overflow-hidden">
      <div className="container">
        <div
          className={`text-center max-w-2xl mx-auto mb-16 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-secondary mb-4">Interface Adaptativa</p>
          <h2 className="text-3xl md:text-4xl lg:text-[2.75rem] font-display font-bold text-foreground mb-5" style={{ lineHeight: '1.15' }}>
            🦅 Inteligência que se adapta à idade
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            O sistema ajusta automaticamente a experiência conforme a faixa etária do usuário.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {phases.map((phase, i) => (
            <div
              key={phase.age}
              onMouseEnter={() => setActivePhase(i as 0 | 1 | 2)}
              onFocus={() => setActivePhase(i as 0 | 1 | 2)}
              onClick={() => setActivePhase(i as 0 | 1 | 2)}
              className={`group relative rounded-3xl bg-card border-2 ${phase.border} p-8 lg:p-10 transition-all duration-500 hover:shadow-2xl ${phase.shadow} hover:-translate-y-2 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: `${200 + i * 120}ms` }}
              tabIndex={0}
            >
              {/* Age tag */}
              <div className="flex items-center justify-center gap-2 mb-4">
                <span className={`inline-block px-4 py-1.5 rounded-full text-xs font-bold ${phase.tag}`}>
                  {phase.age}
                </span>
              </div>

              <h3 className="text-xl font-display font-bold text-foreground mb-3 text-center">{phase.title}</h3>
              <p className="text-muted-foreground leading-relaxed text-center text-sm">{phase.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default AdaptiveSection;
