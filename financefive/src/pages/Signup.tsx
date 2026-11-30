import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff, Check, Sparkles, User, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import logoImg from "@/assets/financefive.jpg";
import { isStrongPassword } from "@/lib/passwordValidation";
import PasswordRequirements from "@/components/PasswordRequirements";

const PLANS = [
  {
    value: "individual",
    name: "Individual",
    icon: User,
    price: "R$ 25,90",
    description: "Todas as funcionalidades, pra uma pessoa.",
  },
  {
    value: "familia",
    name: "Família",
    icon: Users,
    price: "R$ 44,90",
    description: "Até 4 dependentes na mesma conta.",
    highlight: true,
  },
] as const;
const Signup = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    dateOfBirth: "",
    password: "",
    plan:
      searchParams.get("plan") === "familia" ? "familia" : "individual",
  });

  const getAge = (dob: string) => {
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { fullName, email, dateOfBirth, password, plan } = form;

    if (!fullName || !email || !dateOfBirth || !password) {
      toast({
        title: "Preencha todos os campos obrigatórios.",
        variant: "destructive",
      });
      return;
    }

    if (getAge(dateOfBirth) < 18) {
      toast({
        title: "Você precisa ter pelo menos 18 anos para se cadastrar.",
        variant: "destructive",
      });
      return;
    }

    if (!isStrongPassword(password)) {
      toast({
        title: "A senha não atende aos requisitos de segurança.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    const { data: checkout, error: checkoutError } = await supabase.functions.invoke(
      "register-paid-checkout-asaas",
      { body: { fullName, email, dateOfBirth, password, plan } },
    );

    setLoading(false);
    if (checkoutError) {
      toast({ title: checkoutError.message, variant: "destructive" });
      return;
    }
    if (checkout?.url) {
      window.location.assign(checkout.url);
      return;
    }
    toast({
      title: "Não foi possível iniciar o pagamento. Tente novamente.",
      variant: "destructive",
    });
  };

  const update =
    (field: string) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  return (
    <div className="min-h-screen bg-hero-gradient flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3 mb-4">
            <img src={logoImg} alt="FinanceFive" className="h-12 w-auto" />
            <span className="text-2xl font-display font-bold text-primary-foreground tracking-tight">
              FinanceFive
            </span>
          </Link>
          <h1 className="text-2xl font-display font-bold text-primary-foreground">
            Criar conta
          </h1>
          <p className="text-primary-foreground/60 text-sm mt-1">
            Preencha os dados abaixo para começar
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-card rounded-2xl p-8 shadow-2xl space-y-5"
        >
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Nome completo *
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={update("fullName")}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Seu nome"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Email *
            </label>
            <input
              type="email"
              value={form.email}
              onChange={update("email")}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="seu@email.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Data de nascimento *
            </label>
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={update("dateOfBirth")}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Senha *
            </label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={form.password}
                onChange={update("password")}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 pr-12 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Crie uma senha forte"
                required
                minLength={8}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPass ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
            <PasswordRequirements password={form.password} />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Escolha seu plano *
            </label>

            <div className="mb-3 flex items-start gap-2 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-foreground" />
              <p className="text-xs text-accent-foreground">
                <span className="font-semibold">30 dias grátis em qualquer plano.</span>{" "}
                Você não paga nada agora — a cobrança só começa depois do teste,
                e dá pra cancelar quando quiser, sem multa.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PLANS.map((p) => {
                const selected = form.plan === p.value;
                const Icon = p.icon;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, plan: p.value }))
                    }
                    aria-pressed={selected}
                    className={`relative text-left rounded-xl border-2 p-4 transition-all ${
                      selected
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border bg-background hover:border-primary/40"
                    }`}
                  >
                    {p.highlight && (
                      <span className="absolute -top-2.5 right-3 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                        Mais popular
                      </span>
                    )}
                    <div className="mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Icon className="h-4 w-4 text-primary" />
                        {p.name}
                      </span>
                      {selected && <Check className="h-4 w-4 text-primary" />}
                    </div>
                    <p className="font-display text-lg font-bold text-foreground">
                      {p.price}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        /mês
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {p.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97] disabled:opacity-50"
          >
            {loading ? "Criando conta..." : "Continuar para pagamento"}
          </button>

          <p className="text-center text-sm text-muted-foreground">
            Já tem conta?{" "}
            <Link
              to="/login"
              className="text-primary font-medium hover:underline"
            >
              Entrar
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Signup;
