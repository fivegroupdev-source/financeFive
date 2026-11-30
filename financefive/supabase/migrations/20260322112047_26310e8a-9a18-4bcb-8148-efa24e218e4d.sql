
-- Payment modes (admin managed)
CREATE TABLE public.payment_modes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'expense',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_modes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read payment modes" ON public.payment_modes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert payment modes" ON public.payment_modes FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update payment modes" ON public.payment_modes FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete payment modes" ON public.payment_modes FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Fixed income assets (admin managed)
CREATE TABLE public.fixed_income_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fixed_income_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read fi assets" ON public.fixed_income_assets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert fi assets" ON public.fixed_income_assets FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update fi assets" ON public.fixed_income_assets FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete fi assets" ON public.fixed_income_assets FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Stock assets (admin managed)
CREATE TABLE public.stock_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticker text NOT NULL,
  name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stock_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read stock assets" ON public.stock_assets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert stock assets" ON public.stock_assets FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update stock assets" ON public.stock_assets FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete stock assets" ON public.stock_assets FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Option strategies (admin managed)
CREATE TABLE public.option_strategies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  strategy_type text NOT NULL DEFAULT 'venda_put',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.option_strategies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read strategies" ON public.option_strategies FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert strategies" ON public.option_strategies FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update strategies" ON public.option_strategies FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete strategies" ON public.option_strategies FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Primary assets for options (admin managed)
CREATE TABLE public.primary_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticker text NOT NULL,
  name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.primary_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read primary assets" ON public.primary_assets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert primary assets" ON public.primary_assets FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update primary assets" ON public.primary_assets FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete primary assets" ON public.primary_assets FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Plans (admin managed)
CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  period text NOT NULL DEFAULT 'anual',
  price numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read plans" ON public.plans FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert plans" ON public.plans FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update plans" ON public.plans FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete plans" ON public.plans FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Coupons (admin managed)
CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_percent numeric NOT NULL DEFAULT 0,
  plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read active coupons" ON public.coupons FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert coupons" ON public.coupons FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update coupons" ON public.coupons FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete coupons" ON public.coupons FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Add admin CRUD policies to existing tables
CREATE POLICY "Admins can insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update categories" ON public.categories FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete categories" ON public.categories FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Admin policies for quiz tables
CREATE POLICY "Admins can insert quiz categories" ON public.quiz_categories FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update quiz categories" ON public.quiz_categories FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete quiz categories" ON public.quiz_categories FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert quiz questions" ON public.quiz_questions FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update quiz questions" ON public.quiz_questions FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete quiz questions" ON public.quiz_questions FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Admin policies for avatars
CREATE POLICY "Admins can insert avatars" ON public.avatars FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update avatars" ON public.avatars FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete avatars" ON public.avatars FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Admin can view all profiles
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update all profiles" ON public.profiles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Admin can view all user roles
-- (already has "Admins can view all roles" policy)
