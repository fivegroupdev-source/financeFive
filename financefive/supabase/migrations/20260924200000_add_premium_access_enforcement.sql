-- Bloqueio real de acesso premium: até agora `isPremium` só existia como
-- aviso visual (ExpiredTrialBanner, removido nessa mudança) — não havia
-- nenhuma trava efetiva em rota, ação ou banco; alguém sem assinatura
-- conseguia usar o produto inteiro normalmente. Esta migration fecha essa
-- lacuna no nível mais seguro possível: o próprio Postgres, que nunca
-- confia em nada vindo do client (mesmo que a pessoa engane a UI ou chame
-- a API direto, a escrita é barrada aqui).
--
-- Decisão de escopo (confirmada com a Julia em 24/09): o bloqueio é total
-- — sem trial ativo nem assinatura ativa/cancelada-mas-dentro-do-período,
-- a pessoa não consegue criar nem editar nenhum dado de uso do produto
-- (quiz, investimentos simulados, metas, loja, conquistas, dependentes).
--
-- Fora do escopo, de propósito:
--   - DELETE não é bloqueado em nenhuma tabela: apagar os próprios dados é
--     um direito da pessoa (LGPD), independente de estar pagando ou não.
--   - `profiles`: o INSERT dessa tabela acontece dentro de
--     `handle_new_user()`, disparado automaticamente na criação da conta —
--     antes de qualquer assinatura/trial existir de verdade. Bloquear
--     escrita ali quebraria o cadastro de usuários novos.
--   - `subscriptions`, `payment_transactions`, `user_roles` e as tabelas
--     de catálogo (planos, categorias, perguntas de quiz, ativos, etc.):
--     são geridas pelo backend (webhooks/RPCs security definer) ou só por
--     admin (`has_role`) — não são escrita de usuário comum.
--
-- Mesma regra de acesso já usada no frontend (src/lib/subscriptionStatus.ts):
-- trial ainda não vencido, OU assinatura com status 'active', OU
-- assinatura 'canceled' mas ainda dentro do período já pago.

CREATE OR REPLACE FUNCTION public.has_premium_access(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT
        (s.trial_ends_at IS NOT NULL AND s.trial_ends_at > now())
        OR s.status = 'active'
        OR (
          s.status = 'canceled'
          AND s.current_period_end IS NOT NULL
          AND s.current_period_end > now()
        )
      FROM public.subscriptions s
      WHERE s.user_id = p_user_id
    ),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.has_premium_access(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_premium_access(uuid) TO authenticated;

-- Função de trigger genérica: qualquer tabela que anexar isso passa a
-- exigir has_premium_access(auth.uid()) pra INSERT/UPDATE. Não substitui
-- nenhuma policy de RLS existente (que continua garantindo "só a própria
-- linha") — é uma camada adicional por cima, então funciona mesmo em
-- tabelas cujas policies atuais não foram alteradas aqui.
CREATE OR REPLACE FUNCTION public.enforce_premium_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_premium_access(auth.uid()) THEN
    RAISE EXCEPTION 'Ação bloqueada: nenhuma assinatura ativa ou trial em andamento.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_premium_write() FROM PUBLIC;

-- Anexa o trigger nas tabelas de uso do produto (criar e editar).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'transactions',
    'fixed_income_investments',
    'stock_investments',
    'stock_exits',
    'options_investments',
    'quiz_user_answers',
    'quiz_palavra_user_answers',
    'user_avatars',
    'financial_goals',
    'user_items',
    'usuario_conquistas',
    'dependents'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS enforce_premium_write_trigger ON public.%I;',
      t
    );
    EXECUTE format(
      'CREATE TRIGGER enforce_premium_write_trigger
         BEFORE INSERT OR UPDATE ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public.enforce_premium_write();',
      t
    );
  END LOOP;
END $$;
