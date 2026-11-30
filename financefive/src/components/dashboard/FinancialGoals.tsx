import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Plus, Trash2, CheckCircle2, Clock, Flag,
  TrendingUp, Wallet, PiggyBank,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface FinancialGoalsProps {
  showValues: boolean;
}

type GoalType = "poupar" | "valor_final" | "rendimento";
type GoalPeriod = "mensal" | "anual";

interface GoalRow {
  id: string;
  user_id: string;
  name: string;
  goal_type: string;
  period: string;
  target_value: number;
  start_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  poupar: "Poupar",
  valor_final: "Valor Final",
  rendimento: "Rendimento %",
};

const GOAL_PERIOD_LABELS: Record<GoalPeriod, string> = {
  mensal: "Mensal",
  anual: "Anual",
};

const GOAL_TYPE_ICONS: Record<GoalType, typeof PiggyBank> = {
  poupar: PiggyBank,
  valor_final: Wallet,
  rendimento: TrendingUp,
};

const splitGoalNameAndReason = (storedName: string) => {
  const [goalName, ...rest] = storedName.split("||");
  return {
    goalName: (goalName || "").trim(),
    goalReason: rest.join("||").trim(),
  };
};

const FinancialGoals = ({ showValues }: FinancialGoalsProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [goalType, setGoalType] = useState<GoalType>("poupar");
  const [period, setPeriod] = useState<GoalPeriod>("mensal");
  const [targetValue, setTargetValue] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));

  const { data: goals = [] } = useQuery({
    queryKey: ["financial-goals", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("financial_goals")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as GoalRow[];
    },
    enabled: !!user,
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ["transactions-goals", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("transactions")
        .select("amount, type, transaction_date")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: fixedIncome = [] } = useQuery({
    queryKey: ["fi-goals", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("fixed_income_investments")
        .select("amount, rate_annual, start_date")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: stocks = [] } = useQuery({
    queryKey: ["stocks-goals", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("stock_investments")
        .select("buy_price, quantity, start_date")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const totalInvestments = useMemo(() => {
    const fi = fixedIncome.reduce((s, i) => s + Number(i.amount), 0);
    const st = stocks.reduce((s, i) => s + Number(i.buy_price) * Number(i.quantity), 0);
    return fi + st;
  }, [fixedIncome, stocks]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const fullName = reason.trim() ? `${name.trim()} || ${reason.trim()}` : name.trim();
      const { error } = await supabase.from("financial_goals").insert({
        user_id: user!.id,
        name: fullName,
        goal_type: goalType,
        period,
        target_value: parseFloat(targetValue),
        start_date: startDate,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financial-goals"] });
      toast.success("Meta criada com sucesso!");
      resetForm();
    },
    onError: () => toast.error("Erro ao criar meta"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("financial_goals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financial-goals"] });
      toast.success("Meta removida!");
    },
    onError: () => toast.error("Erro ao remover meta"),
  });

  const resetForm = () => {
    setName("");
    setReason("");
    setGoalType("poupar");
    setPeriod("mensal");
    setTargetValue("");
    setStartDate(new Date().toISOString().slice(0, 10));
    setShowForm(false);
  };

  const evaluateGoal = (goal: GoalRow) => {
    const now = new Date();
    const start = new Date(goal.start_date);
    const gType = goal.goal_type as GoalType;
    const gPeriod = goal.period as GoalPeriod;

    if (gType === "poupar") {
      // Filter transactions in the current period
      const savings = transactions.reduce((acc, t) => {
        const td = new Date(t.transaction_date);
        const inPeriod = gPeriod === "mensal"
          ? td.getMonth() === now.getMonth() && td.getFullYear() === now.getFullYear()
          : td.getFullYear() === now.getFullYear();
        if (!inPeriod) return acc;
        return t.type === "receita" ? acc + Number(t.amount) : acc - Number(t.amount);
      }, 0);
      const progress = goal.target_value > 0 ? Math.min((Math.max(savings, 0) / goal.target_value) * 100, 100) : 0;
      return { current: Math.max(savings, 0), target: goal.target_value, progress, achieved: savings >= goal.target_value };
    }

    if (gType === "valor_final") {
      const progress = goal.target_value > 0 ? Math.min((totalInvestments / goal.target_value) * 100, 100) : 0;
      return { current: totalInvestments, target: goal.target_value, progress, achieved: totalInvestments >= goal.target_value };
    }

    if (gType === "rendimento") {
      // Calculate weighted average return from fixed income
      const totalFI = fixedIncome.reduce((s, i) => s + Number(i.amount), 0);
      const weightedRate = totalFI > 0
        ? fixedIncome.reduce((s, i) => s + Number(i.rate_annual) * Number(i.amount), 0) / totalFI
        : 0;
      const currentRate = gPeriod === "mensal"
        ? (Math.pow(1 + weightedRate / 100, 1 / 12) - 1) * 100
        : weightedRate;
      const progress = goal.target_value > 0 ? Math.min((currentRate / goal.target_value) * 100, 100) : 0;
      return { current: currentRate, target: goal.target_value, progress, achieved: currentRate >= goal.target_value };
    }

    return { current: 0, target: goal.target_value, progress: 0, achieved: false };
  };

  const fmt = (v: number) =>
    showValues ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "R$ •••••";

  const fmtPercent = (v: number) =>
    showValues ? `${v.toFixed(2)}%` : "•••%";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-display font-bold text-foreground flex items-center gap-2">
          <Flag className="w-5 h-5 text-primary" />
          Metas Financeiras
        </h3>
        <Button
          size="sm"
          onClick={() => setShowForm(!showForm)}
          className="border border-[#D5B662] bg-[#E7C86D] text-[#10264F] hover:bg-[#F2D88E]"
        >
          <Plus className="w-4 h-4 mr-1" />
          {showForm ? "Cancelar" : "Nova Lista"}
        </Button>
      </div>

      {showForm && (
        <Card className="animate-fade-in border-[#D7E3FA]">
          <CardContent className="pt-6 space-y-4">
            <div className="rounded-xl border border-[#D7E3FA] bg-[#F6FAFF] p-3">
              <p className="text-sm font-semibold text-[#163975]">Registro de metas (tabela)</p>
              <p className="text-xs text-[#5C6F95]">Preencha sua meta e o motivo para manter seu foco.</p>
            </div>

            <div className="hidden md:grid grid-cols-12 gap-2 rounded-lg border border-[#D7E3FA] bg-[#ECF3FF] px-3 py-2 text-xs font-semibold text-[#3F5F96]">
              <div className="col-span-3">Meta</div>
              <div className="col-span-3">Motivo</div>
              <div className="col-span-2">Tipo</div>
              <div className="col-span-2">Período</div>
              <div className="col-span-2">Valor e Data</div>
            </div>

            <div className="grid gap-3 rounded-xl border border-[#D7E3FA] bg-white p-3 md:grid-cols-12">
              <div className="md:col-span-3">
                <Label>Meta</Label>
                <Input placeholder="Ex: Reserva de emergência" value={name} onChange={(e) => setName(e.target.value)} />
              </div>

              <div className="md:col-span-3">
                <Label>Motivo</Label>
                <Input placeholder="Ex: Segurança da família" value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>

              <div className="md:col-span-2">
                <Label>Tipo</Label>
                <Select value={goalType} onValueChange={(v) => setGoalType(v as GoalType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="poupar">Poupar</SelectItem>
                    <SelectItem value="valor_final">Valor Final</SelectItem>
                    <SelectItem value="rendimento">Rendimento %</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Label>Período</Label>
                <Select value={period} onValueChange={(v) => setPeriod(v as GoalPeriod)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mensal">Mensal</SelectItem>
                    <SelectItem value="anual">Anual</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-2 grid grid-cols-2 gap-3">
                <div>
                  <Label>{goalType === "rendimento" ? "Meta (%)" : "Valor (R$)"}</Label>
                  <Input
                    type="number"
                    placeholder={goalType === "rendimento" ? "Ex: 12" : "Ex: 5000"}
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    min={0}
                  />
                </div>
                <div>
                  <Label>Data início</Label>
                  <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
              </div>
            </div>

            <Button
              className="w-full border border-[#D5B662] bg-[#E7C86D] text-[#10264F] hover:bg-[#F2D88E]"
              onClick={() => saveMutation.mutate()}
              disabled={!name || !targetValue || saveMutation.isPending}
            >
              {saveMutation.isPending ? "Salvando..." : "Salvar Nova Lista"}
            </Button>
          </CardContent>
        </Card>
      )}

      {goals.length === 0 && !showForm && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <Flag className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">Nenhuma meta cadastrada ainda.</p>
            <p className="text-xs">Crie sua primeira lista de metas financeiras!</p>
          </CardContent>
        </Card>
      )}

      {goals.map((goal) => {
        const gType = goal.goal_type as GoalType;
        const gPeriod = goal.period as GoalPeriod;
        const { current, target, progress, achieved } = evaluateGoal(goal);
        const { goalName, goalReason } = splitGoalNameAndReason(goal.name);
        const Icon = GOAL_TYPE_ICONS[gType] || Flag;
        const isPercent = gType === "rendimento";

        return (
          <Card key={goal.id} className="animate-fade-in">
            <CardContent className="pt-5 pb-4 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-primary/10">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground">{goalName}</p>
                    <p className="text-xs text-muted-foreground">
                      {GOAL_TYPE_LABELS[gType]} • {GOAL_PERIOD_LABELS[gPeriod]}
                    </p>
                    {goalReason && (
                      <p className="mt-1 text-xs text-[#5C6F95]">Motivo: {goalReason}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {achieved ? (
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                  ) : (
                    <Clock className="w-5 h-5 text-muted-foreground" />
                  )}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Excluir meta?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Essa ação não pode ser desfeita.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteMutation.mutate(goal.id)}>
                          Excluir
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Atual</span>
                <span className="font-semibold text-foreground">
                  {isPercent ? fmtPercent(current) : fmt(current)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Meta</span>
                <span className="font-semibold text-foreground">
                  {isPercent ? fmtPercent(target) : fmt(target)}
                </span>
              </div>

              <Progress value={showValues ? progress : 0} className="h-2" />

              <p className={`text-xs font-medium text-right ${achieved ? "text-primary" : "text-muted-foreground"}`}>
                {showValues ? (achieved ? "Meta atingida! 🎉" : `${progress.toFixed(1)}% concluído`) : "•••%"}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default FinancialGoals;
