import { Home, Receipt, TrendingUp, Gamepad, Bird, Target } from "lucide-react";

interface BottomNavProps {
  active: string;
  onNavigate: (tab: string) => void;
}

const tabs = [
  { id: "home", label: "Início", icon: Home },
  { id: "finance", label: "Finanças", icon: Receipt },
  { id: "investments", label: "Investimentos", icon: TrendingUp },
  { id: "independence", label: "IF", icon: Target },
  { id: "game", label: "Game", icon: Gamepad },
  { id: "profile", label: "Perfil", icon: Bird },
];

const BottomNav = ({ active, onNavigate }: BottomNavProps) => (
  <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-50 sm:hidden">
    <div className="flex items-center justify-around h-16">
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onNavigate(tab.id)}
            data-tour={`nav-${tab.id}`}
            className={`flex items-center justify-center p-2.5 rounded-xl border transition-all duration-200 active:scale-95 ${
              isActive
                ? "bg-[#FFF4CC] text-[#1E3A5F] border-[#FFD98A] shadow-[0_4px_10px_rgba(255,184,0,0.2)]"
                : "text-[#4F637E] border-transparent hover:bg-[#EAF4FF] hover:text-[#1E3A5F] hover:border-[#C7DDF7] hover:shadow-[0_4px_10px_rgba(30,58,95,0.08)]"
            }`}
            title={tab.label}
          >
            <tab.icon className="w-5 h-5" />
          </button>
        );
      })}
    </div>
  </nav>
);

export default BottomNav;
