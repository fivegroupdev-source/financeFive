-- Revoke EXECUTE on the new get_quiz_questions function from public/anon/authenticated
REVOKE EXECUTE ON FUNCTION public.get_quiz_questions(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_quiz_questions(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_quiz_questions(text) FROM authenticated;