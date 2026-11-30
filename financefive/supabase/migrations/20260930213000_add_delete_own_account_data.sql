-- Direito de exclusão (LGPD, Art. 18, V): hoje não existe nenhum jeito da
-- pessoa apagar a própria conta de ponta a ponta -- só dá pra apagar linha
-- por linha manualmente. Esta função apaga TODOS os dados pessoais da
-- própria conta de uma vez (chamada pela Edge Function `delete-account`,
-- que depois remove o usuário do sistema de autenticação).
--
-- Segurança: nunca recebe um id de fora -- só opera em auth.uid(), então
-- ninguém consegue apagar a conta de outra pessoa chamando essa função.
-- Deliberadamente NÃO apaga tabelas de catálogo/admin (planos, categorias,
-- perguntas, ativos) -- essas nunca são dado pessoal.

CREATE OR REPLACE FUNCTION public.delete_own_account_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado.' USING ERRCODE = 'insufficient_privilege';
  END IF;

  DELETE FROM public.transactions WHERE user_id = v_uid;
  DELETE FROM public.fixed_income_investments WHERE user_id = v_uid;
  DELETE FROM public.stock_investments WHERE user_id = v_uid; -- cascade apaga stock_exits junto (FK ON DELETE CASCADE)
  DELETE FROM public.options_investments WHERE user_id = v_uid;
  DELETE FROM public.quiz_user_answers WHERE user_id = v_uid;
  DELETE FROM public.quiz_palavra_user_answers WHERE user_id = v_uid;
  DELETE FROM public.user_avatars WHERE user_id = v_uid;
  DELETE FROM public.financial_goals WHERE user_id = v_uid;
  DELETE FROM public.user_items WHERE user_id = v_uid;
  DELETE FROM public.usuario_conquistas WHERE usuario_id = v_uid;
  DELETE FROM public.dependents WHERE responsible_user_id = v_uid;
  DELETE FROM public.payment_transactions WHERE user_id = v_uid;
  DELETE FROM public.subscriptions WHERE user_id = v_uid;
  DELETE FROM public.user_roles WHERE user_id = v_uid;
  DELETE FROM public.profiles WHERE user_id = v_uid;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_own_account_data() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_account_data() TO authenticated;
