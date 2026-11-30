
-- Fixed Income investments
CREATE TABLE public.fixed_income_investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  broker text NOT NULL,
  asset_name text NOT NULL,
  amount numeric NOT NULL,
  rate_annual numeric NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.fixed_income_investments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own fixed income" ON public.fixed_income_investments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own fixed income" ON public.fixed_income_investments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own fixed income" ON public.fixed_income_investments FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own fixed income" ON public.fixed_income_investments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Stock investments
CREATE TABLE public.stock_investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  broker text NOT NULL,
  asset_name text NOT NULL,
  buy_price numeric NOT NULL,
  quantity numeric NOT NULL,
  start_date date NOT NULL,
  description text,
  num_exits integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stock_investments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own stocks" ON public.stock_investments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own stocks" ON public.stock_investments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own stocks" ON public.stock_investments FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own stocks" ON public.stock_investments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Stock exits
CREATE TABLE public.stock_exits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stock_investment_id uuid NOT NULL REFERENCES public.stock_investments(id) ON DELETE CASCADE,
  exit_date date NOT NULL,
  exit_price numeric NOT NULL,
  exit_quantity numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stock_exits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own stock exits" ON public.stock_exits FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.stock_investments si WHERE si.id = stock_investment_id AND si.user_id = auth.uid())
);
CREATE POLICY "Users can insert own stock exits" ON public.stock_exits FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.stock_investments si WHERE si.id = stock_investment_id AND si.user_id = auth.uid())
);
CREATE POLICY "Users can delete own stock exits" ON public.stock_exits FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.stock_investments si WHERE si.id = stock_investment_id AND si.user_id = auth.uid())
);

-- Options investments
CREATE TABLE public.options_investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  broker text NOT NULL,
  strategy text NOT NULL,
  primary_asset text,
  strike numeric NOT NULL,
  premium numeric NOT NULL,
  quantity numeric NOT NULL,
  entry_date date NOT NULL,
  expiration_date date NOT NULL,
  exit_date date,
  exit_premium numeric,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.options_investments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own options" ON public.options_investments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own options" ON public.options_investments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own options" ON public.options_investments FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own options" ON public.options_investments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Triggers for updated_at
CREATE TRIGGER update_fixed_income_updated_at BEFORE UPDATE ON public.fixed_income_investments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_stocks_updated_at BEFORE UPDATE ON public.stock_investments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_options_updated_at BEFORE UPDATE ON public.options_investments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
