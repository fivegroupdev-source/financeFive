-- Fix privilege escalation in user_roles
CREATE POLICY "Only admins can insert user roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can update user roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can delete user roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Fix exposed coupons data
DROP POLICY IF EXISTS "Anyone can read active coupons" ON public.coupons;
CREATE POLICY "Anyone can read active coupons"
ON public.coupons
FOR SELECT
TO authenticated
USING (is_active = true AND (end_date IS NULL OR end_date >= CURRENT_DATE));

-- Add missing UPDATE policy to stock_exits
CREATE POLICY "Users can update own stock exits"
ON public.stock_exits
FOR UPDATE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM stock_investments si
  WHERE si.id = stock_exits.stock_investment_id AND si.user_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM stock_investments si
  WHERE si.id = stock_exits.stock_investment_id AND si.user_id = auth.uid()
));