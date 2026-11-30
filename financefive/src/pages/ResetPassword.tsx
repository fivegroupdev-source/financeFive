import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff } from "lucide-react";
import logoImg from "@/assets/financefive.jpg";

const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [valid, setValid] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // Listen for the PASSWORD_RECOVERY event (works with PKCE / hash / OTP flows)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setValid(true);
        setChecking(false);
      }
    });

    const init = async () => {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const hash = window.location.hash;

      // PKCE flow — exchange the code for a session
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!cancelled) {
          if (error) {
            setValid(false);
          } else {
            setValid(true);
            // clean the URL
            window.history.replaceState({}, "", "/reset-password");
          }
          setChecking(false);
        }
        return;
      }

      // Legacy hash flow
      if (hash && hash.includes("type=recovery")) {
        if (!cancelled) {
          setValid(true);
          setChecking(false);
        }
        return;
      }

      // Maybe the session is already there (event fired before listener attached)
      const { data: { session } } = await supabase.auth.getSession();
      if (!cancelled) {
        if (session) {
          setValid(true);
        }
        setChecking(false);
      }
    };

    init();

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast({ title: "A senha deve ter pelo menos 6 caracteres.", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      toast({ title: error.message, variant: "destructive" });
    } else {
      toast({ title: "Senha redefinida com sucesso!" });
      await supabase.auth.signOut();
      navigate("/login");
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-hero-gradient flex items-center justify-center px-4">
        <p className="text-primary-foreground">Validando link...</p>
      </div>
    );
  }

  if (!valid) {
    return (
      <div className="min-h-screen bg-hero-gradient flex items-center justify-center px-4">
        <div className="bg-card rounded-2xl p-8 shadow-2xl text-center space-y-4 max-w-md">
          <p className="text-foreground font-medium">Link inválido ou expirado.</p>
          <Link to="/forgot-password" className="text-sm text-primary hover:underline">
            Solicitar novo link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-hero-gradient flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3 mb-4">
            <img src={logoImg} alt="FinanceFive" className="h-12 w-auto" />
            <span className="text-2xl font-display font-bold text-primary-foreground tracking-tight">FinanceFive</span>
          </Link>
          <h1 className="text-2xl font-display font-bold text-primary-foreground">Nova senha</h1>
        </div>

        <form onSubmit={handleSubmit} className="bg-card rounded-2xl p-8 shadow-2xl space-y-5">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Nova senha</label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 pr-12 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Mínimo 6 caracteres"
                required
                minLength={6}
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
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all active:scale-[0.97] disabled:opacity-50"
          >
            {loading ? "Salvando..." : "Redefinir senha"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
