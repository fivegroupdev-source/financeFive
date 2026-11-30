
-- Categories for transactions
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  icon TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read categories" ON public.categories FOR SELECT TO authenticated USING (true);

-- Insert default categories
INSERT INTO public.categories (name, type, icon) VALUES
  ('Salário', 'income', 'Briefcase'),
  ('Freelance', 'income', 'Laptop'),
  ('Investimentos', 'income', 'TrendingUp'),
  ('Outros (Receita)', 'income', 'Plus'),
  ('Alimentação', 'expense', 'UtensilsCrossed'),
  ('Transporte', 'expense', 'Car'),
  ('Moradia', 'expense', 'Home'),
  ('Saúde', 'expense', 'Heart'),
  ('Educação', 'expense', 'GraduationCap'),
  ('Lazer', 'expense', 'Gamepad2'),
  ('Vestuário', 'expense', 'Shirt'),
  ('Outros (Gasto)', 'expense', 'Minus');

-- Transactions table
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount NUMERIC(12,2) NOT NULL,
  description TEXT,
  category_id UUID REFERENCES public.categories(id),
  payment_mode TEXT NOT NULL DEFAULT 'pix' CHECK (payment_mode IN ('pix', 'credit', 'debit', 'cash', 'transfer', 'boleto')),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own transactions" ON public.transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transactions" ON public.transactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own transactions" ON public.transactions FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own transactions" ON public.transactions FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
