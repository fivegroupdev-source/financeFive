DO $$
DECLARE tbl record;
BEGIN
  FOR tbl IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname='public'
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', tbl.relname);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', tbl.relname);
  END LOOP;
END $$;

GRANT SELECT ON public.plans TO anon;
GRANT SELECT ON public.shop_items TO anon;
GRANT SELECT ON public.avatars TO anon;
GRANT SELECT ON public.quiz_categories TO anon;
GRANT SELECT ON public.categories TO anon;
GRANT SELECT ON public.payment_modes TO anon;
GRANT SELECT ON public.option_strategies TO anon;
GRANT SELECT ON public.primary_assets TO anon;
GRANT SELECT ON public.stock_assets TO anon;
GRANT SELECT ON public.fixed_income_assets TO anon;
GRANT SELECT ON public.monthly_rates TO anon;