-- Create public view for quiz questions (excludes correct_answers and explanation)
-- Using SECURITY DEFINER behavior via owner privileges (no security_invoker)
CREATE OR REPLACE VIEW public.quiz_questions_public AS
SELECT
  id,
  question,
  option_a,
  option_b,
  option_c,
  option_d,
  answer_type,
  category_id,
  audience,
  is_active,
  created_at
FROM public.quiz_questions
WHERE is_active = true;

-- Grant SELECT on view to authenticated role
GRANT SELECT ON public.quiz_questions_public TO authenticated;

-- Restrict direct SELECT on quiz_questions table to admins only
DROP POLICY IF EXISTS "Anyone can read active quiz questions" ON public.quiz_questions;
CREATE POLICY "Admins can read quiz questions"
ON public.quiz_questions
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));