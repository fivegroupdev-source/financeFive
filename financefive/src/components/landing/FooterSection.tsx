import { Smartphone, Star } from "lucide-react";
import { Link } from "react-router-dom";
import logoImg from "@/assets/financefive.jpg";

const FooterSection = () => (
  <footer className="bg-navy-surface text-primary-foreground/80 py-20">
    <div className="container">
      <div className="grid md:grid-cols-3 gap-12 lg:gap-16 mb-16">
        {/* Brand */}
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <img src={logoImg} alt="FinanceFive" className="h-11 w-auto" />
            <span className="text-lg font-display font-bold text-primary-foreground tracking-tight">
              FinanceFive
            </span>
          </div>
          <p className="text-sm text-primary-foreground/40 leading-relaxed max-w-xs">
            Educação financeira gamificada para toda a família. 🦅 Invista no futuro dos seus filhos.
          </p>
        </div>

        {/* Links */}
        <div>
          <h4 className="font-display font-semibold text-primary-foreground text-sm tracking-wide uppercase mb-5">Legal</h4>
          <ul className="space-y-3.5 text-sm">
            <li><a href="#" className="text-primary-foreground/50 hover:text-accent transition-colors duration-200">Política de Segurança</a></li>
            <li><Link to="/privacidade" className="text-primary-foreground/50 hover:text-accent transition-colors duration-200">Política de Privacidade (LGPD)</Link></li>
            <li><a href="#" className="text-primary-foreground/50 hover:text-accent transition-colors duration-200">Contato</a></li>
          </ul>
        </div>

        {/* PWA */}
        <div>
          <h4 className="font-display font-semibold text-primary-foreground text-sm tracking-wide uppercase mb-5">Tecnologia</h4>
          <div className="inline-flex items-center gap-4 border border-primary-foreground/10 rounded-2xl px-6 py-4 bg-primary-foreground/[0.03]">
            <Smartphone className="w-5 h-5 text-accent" />
            <div>
              <p className="text-sm font-semibold text-primary-foreground">📱 Tecnologia PWA</p>
              <p className="text-xs text-primary-foreground/35 mt-0.5">Instale como um app no seu celular</p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-primary-foreground/[0.07] pt-8 text-center text-xs text-primary-foreground/25">
        © {new Date().getFullYear()} MSavy. Todos os direitos reservados.
      </div>
    </div>
  </footer>
);

export default FooterSection;
