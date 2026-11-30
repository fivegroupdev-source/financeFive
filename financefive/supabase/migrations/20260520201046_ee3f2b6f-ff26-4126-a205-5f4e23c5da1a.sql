-- Drop the security definer view (linter error)
DROP VIEW IF EXISTS public.quiz_questions_public;

-- Create a function to return quiz questions for a given audience
-- This function is SECURITY DEFINER so it bypasses RLS on quiz_questions,
-- but it only exposes non-sensitive columns.
CREATE OR REPLACE FUNCTION public.get_quiz_questions(audience_param text)
RETURNS TABLE (
  id uuid,
  question text,
  option_a text,
  option_b text,
  option_c text,
  option_d text,
  answer_type text,
  category_id uuid,
  audience text,
  is_active boolean,
  created_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    q.id,
    q.question,
    q.option_a,
    q.option_b,
    q.option_c,
    q.option_d,
    q.answer_type,
    q.category_id,
    q.audience,
    q.is_active,
    q.created_at
  FROM public.quiz_questions q
  WHERE q.is_active = true
    AND q.audience = audience_param;
$$;

-- Restrict direct SELECT on quiz_questions table to admins only
DROP POLICY IF EXISTS "Admins can read quiz questions" ON public.quiz_questions;
CREATE POLICY "Admins can read quiz questions"
ON public.quiz_questions
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));