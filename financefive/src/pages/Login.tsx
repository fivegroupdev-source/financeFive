import { useEffect, useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import logoImg from "@/assets/financefive.jpg";

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [password, setPassword] = useState("");

  // Cadastro pago (Asaas) não deixa sessão de navegador — o checkout é
  // criado com service role, sem login automático. Por isso o retorno de
  // sucesso do pagamento manda pra cá, não pro dashboard. Sem esse aviso,
  // a pessoa que acabou de pagar cairia numa tela de login "do nada" e
  // pensaria que algo deu errado.
  useEffect(() => {
    const checkoutStatus = searchParams.get("checkout");
    if (checkoutStatus === "success") {
      toast({
        title: "Pagamento confirmado!",
        description: "Sua assinatura foi criada. Faça login para começar.",
      });
      const next = new URLSearchParams(searchParams);
      next.delete("checkout");
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({ title: "Preencha email e senha.", variant: "destructive" });
      return;
    }

    setLoading(true);
    const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setLoading(false);
      const msg = error.message?.toLowerCase() || "";
      let friendly = "Não foi possível entrar. Tente novamente.";
      if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
        friendly = "Email ou senha incorretos. Verifique seus dados e tente novamente.";
      } else if (msg.includes("email not confirmed")) {
        friendly = "Confirme seu email antes de entrar. Verifique sua caixa de entrada.";
      } else if (msg.includes("too many")) {
        friendly = "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
      }
      toast({ title: friendly, variant: "destructive" });
      return;
    }

    // Check if user is blocked
    const { data: profileData } = await supabase.from("profiles").select("is_blocked").eq("user_id", authData.user.id).single();
    if (profileData?.is_blocked) {
      await supabase.auth.signOut();
      setLoading(false);
      toast({ title: "Sua conta foi bloqueada. Entre em contato com o administrador.", variant: "destructive" });
      return;
    }

    // Check if user is admin → redirect to admin panel
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", authData.user.id).eq("role", "admin");
    setLoading(false);
    if (roles && roles.length > 0) {
      navigate("/admin");
    } else {
      navigate("/dashboard");
    }
  };

  return (
    <div className="min-h-screen bg-hero-gradient flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3 mb-4">
            <img src={logoImg} alt="FinanceFive" className="h-12 w-auto" />
            <span className="text-2xl font-display font-bold text-primary-foreground tracking-tight">FinanceFive</span>
          </Link>
          <h1 className="text-2xl font-display font-bold text-primary-foreground">Entrar</h1>
          <p className="text-primary-foreground/60 text-sm mt-1">Bem-vindo, espero que aproveite!</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-card rounded-2xl p-8 shadow-2xl space-y-5">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="seu@email.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Senha</label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 pr-12 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Sua senha"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="text-right">
            <Link to="/forgot-password" className="text-sm text-primary hover:underline">
              Esqueci minha senha
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97] disabled:opacity-50"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>

          <p className="text-center text-sm text-muted-foreground">
            Não tem conta?{" "}
            <Link to="/signup" className="text-primary font-medium hover:underline">Criar conta</Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Login;
