
CREATE TABLE public.monthly_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year_month text NOT NULL UNIQUE,
  selic numeric NULL,
  cdi numeric NULL,
  ipca numeric NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.monthly_rates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can read monthly_rates"
  ON public.monthly_rates FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can insert monthly_rates"
  ON public.monthly_rates FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update monthly_rates"
  ON public.monthly_rates FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete monthly_rates"
  ON public.monthly_rates FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
