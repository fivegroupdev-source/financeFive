import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // If browser was closed and reopened, sign out to force re-login
    const isExistingTab = sessionStorage.getItem("msavy_active_session");
    const hash = window.location.hash;
    const search = window.location.search;
    const pathname = window.location.pathname;
    const isRecoveryFlow =
      pathname.startsWith("/reset-password") ||
      (hash && hash.includes("type=recovery")) ||
      (search && search.includes("code="));
    // Retorno do checkout (Asaas ou Mercado Pago): o gateway redireciona de
    // volta pra cá com ?checkout=success|cancel|expired na URL. Isso conta
    // como "reabrir o navegador" pro teste acima (sessionStorage some ao
    // trocar de contexto, especialmente no app mobile), e derrubava a sessão
    // bem na volta do pagamento — obrigando login de novo. Um redirect de
    // pagamento não é o usuário fechando o navegador, então não desloga.
    const isCheckoutReturn = Boolean(search && search.includes("checkout="));

    const initAuth = async () => {
      if (!isExistingTab && !isRecoveryFlow && !isCheckoutReturn) {
        // Browser was closed — clear persisted session (but not during password recovery)
        await supabase.auth.signOut();
        setLoading(false);
        sessionStorage.setItem("msavy_active_session", "1");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      setLoading(false);
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
      if (session) {
        sessionStorage.setItem("msavy_active_session", "1");
      }
    });

    initAuth();

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, loading, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
};
