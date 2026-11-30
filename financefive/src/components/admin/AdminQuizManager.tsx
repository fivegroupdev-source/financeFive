import { useState } from "react";
import { ListChecks, PenLine, Database } from "lucide-react";
import AdminQuizQuestions from "@/components/admin/AdminQuizQuestions";
import AdminQuizPalavra from "@/components/admin/AdminQuizPalavra";
import CSVManager from "@/components/admin/CSVManager";

type Tab = "questions" | "palavra" | "csv";

const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: "questions", label: "Perguntas Gerais", icon: ListChecks },
  { id: "palavra", label: "Completar Frase", icon: PenLine },
  { id: "csv", label: "Importar / Exportar Planilha", icon: Database },
];

const AdminQuizManager = () => {
  const [tab, setTab] = useState<Tab>("questions");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 border-b border-border overflow-x-auto pb-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-[5px] transition-colors whitespace-nowrap ${
              tab === id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "questions" && <AdminQuizQuestions />}
      {tab === "palavra" && <AdminQuizPalavra />}
      {tab === "csv" && (
        <CSVManager 
          tables={["quiz_questions", "quiz_categories", "quiz_palavra"]} 
        />
      )}
    </div>
  );
};

export default AdminQuizManager;