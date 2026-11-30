import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Shield, Users, Tag, CreditCard, Layers, Award, FileQuestion, TrendingUp, Briefcase, DollarSign, LogOut, BarChart3 } from "lucide-react";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminCategories from "@/components/admin/AdminCategories";
import AdminPaymentModes from "@/components/admin/AdminPaymentModes";
import AdminFixedAssets from "@/components/admin/AdminFixedAssets";
import AdminStockAssets from "@/components/admin/AdminStockAssets";
import AdminStrategies from "@/components/admin/AdminStrategies";
import AdminPrimaryAssets from "@/components/admin/AdminPrimaryAssets";
import AdminPlans from "@/components/admin/AdminPlans";
import AdminCoupons from "@/components/admin/AdminCoupons";
import AdminAvatars from "@/components/admin/AdminAvatars";
import AdminQuizCategories from "@/components/admin/AdminQuizCategories";
import AdminPayments from "@/components/admin/AdminPayments";
import AdminMonthlyRates from "@/components/admin/AdminMonthlyRates";
import AdminShopItems from "@/components/admin/AdminShopItems";

// 1. IMPORTAÇÃO NOVA: Adicionando o gerenciador de quizzes e removendo as chamadas individuais
import AdminQuizManager from "@/components/admin/AdminQuizManager"; 

// 2. TIPO ATUALIZADO: Trocamos "quiz_questions" e "quiz_palavra" por um único "quiz_manager"
type Section = "users" | "categories" | "payment_modes" | "fi_assets" | "stock_assets" | "strategies" | "primary_assets" | "plans" | "coupons" | "avatars" | "quiz_categories" | "quiz_manager" | "payments" | "monthly_rates" | "shop_items";

// 3. MENU ATUALIZADO: Juntamos os dois botões antigos em um só
const MENU: { id: Section; label: string; icon: any }[] = [
  { id: "users", label: "Usuários", icon: Users },
  { id: "categories", label: "Categorias", icon: Tag },
  { id: "payment_modes", label: "Modos Pagamento", icon: CreditCard },
  { id: "fi_assets", label: "Ativos Renda Fixa", icon: Briefcase },
  { id: "stock_assets", label: "Ativos Renda Variável", icon: TrendingUp },
  { id: "strategies", label: "Estratégias Opções", icon: Layers },
  { id: "primary_assets", label: "Ativos Primários", icon: DollarSign },
  { id: "plans", label: "Planos", icon: CreditCard },
  { id: "coupons", label: "Cupons", icon: Tag },
  { id: "avatars", label: "Avatares", icon: Award },
  { id: "quiz_categories", label: "Categorias Quiz", icon: FileQuestion },
  { id: "quiz_manager", label: "Gerenciar Quizzes", icon: FileQuestion }, // <-- BOTÃO UNIFICADO AQUI
  { id: "payments", label: "Relatórios", icon: BarChart3 },
  { id: "monthly_rates", label: "Taxas Mensais", icon: TrendingUp },
  { id: "shop_items", label: "Lojinha", icon: Award },
];

const AdminPanel = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState<Section>("users");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Check admin role
  const { data: isAdmin, isLoading } = useQuery({
    queryKey: ["is-admin", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user!.id).eq("role", "admin");
      return (data || []).length > 0;
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate("/dashboard", { replace: true });
  }, [isAdmin, isLoading, navigate]);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Carregando...</p></div>;
  if (!isAdmin) return null;

  const currentMenu = MENU.find((m) => m.id === section);

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar - desktop */}
      <aside className="hidden lg:flex w-64 flex-col bg-card border-r border-border">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />
            <h1 className="font-display font-bold text-lg text-foreground">Admin MSavy</h1>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {MENU.map((item) => (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                section === item.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-border">
          <button onClick={signOut} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
            <LogOut className="w-4 h-4" /> Sair
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="lg:hidden bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between sticky top-0 z-40">
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            <span className="font-display font-bold">Admin</span>
          </button>
          <span className="text-sm font-medium">{currentMenu?.label}</span>
        </header>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-card border-b border-border p-3 space-y-1 z-30">
            {MENU.map((item) => (
              <button
                key={item.id}
                onClick={() => { setSection(item.id); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  section === item.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </button>
            ))}
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8 overflow-y-auto">
          {section === "users" && <AdminUsers />}
          {section === "categories" && <AdminCategories />}
          {section === "payment_modes" && <AdminPaymentModes />}
          {section === "fi_assets" && <AdminFixedAssets />}
          {section === "stock_assets" && <AdminStockAssets />}
          {section === "strategies" && <AdminStrategies />}
          {section === "primary_assets" && <AdminPrimaryAssets />}
          {section === "plans" && <AdminPlans />}
          {section === "coupons" && <AdminCoupons />}
          {section === "avatars" && <AdminAvatars />}
          {section === "quiz_categories" && <AdminQuizCategories />}
          
          {/* 4. RENDERIZAÇÃO ATUALIZADA: Chamando o componente unificado */}
          {section === "quiz_manager" && <AdminQuizManager />}
          
          {section === "payments" && <AdminPayments />}
          {section === "monthly_rates" && <AdminMonthlyRates />}
          {section === "shop_items" && <AdminShopItems />}
        </main>
      </div>
    </div>
  );
};

export default AdminPanel;