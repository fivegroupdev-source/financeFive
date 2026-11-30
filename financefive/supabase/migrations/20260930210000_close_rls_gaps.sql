-- Fecha um padrão de falha que já apareceu uma vez nesse projeto: uma tabela
-- fica com Row Level Security desligado no banco real, mesmo que o código
-- local (ou até uma policy já criada) sugira o contrário. Foi assim que
-- achamos `categories` aberta essa semana (policy existia, RLS nunca tinha
-- sido ligado na tabela em si). Esta migration audita e fecha as outras
-- tabelas que não tinham nenhuma migration local ligando RLS.
--
-- Toda linha de `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` e todo
-- `CREATE POLICY` aqui é seguro de rodar de novo (idempotente): não quebra
-- nada se a tabela já estiver protegida, e não quebra nenhum fluxo hoje
-- porque nenhuma dessas tabelas depende de escrita direta do client sem
-- dono (auth.uid()) -- conferido lendo o código antes de escrever isto.

-- ─────────────────────────────────────────────────────────────────────────
-- payment_transactions: a mais sensível das seis (valor, status, bandeira e
-- final do cartão de cada cobrança). Só é escrita pelas Edge Functions via
-- service role (que ignora RLS) -- o client nunca grava aqui diretamente.
-- Adiciono só leitura da própria linha; sem policy de INSERT/UPDATE/DELETE
-- pro client, porque hoje nada legítimo precisa disso.
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own payment transactions" ON public.payment_transactions;
CREATE POLICY "Users can view own payment transactions"
  ON public.payment_transactions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────
-- usuario_conquistas: progresso de conquistas por usuário. O client faz
-- select e upsert direto nessa tabela (GameTab.tsx), então sem RLS
-- qualquer pessoa logada conseguiria ler ou sobrescrever o progresso de
-- qualquer outra pessoa só forjando o usuario_id no payload. Segue o mesmo
-- padrão já usado em quiz_user_answers/user_avatars (dono da linha).
ALTER TABLE public.usuario_conquistas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own achievements" ON public.usuario_conquistas;
DROP POLICY IF EXISTS "Users can insert own achievements" ON public.usuario_conquistas;
DROP POLICY IF EXISTS "Users can update own achievements" ON public.usuario_conquistas;
CREATE POLICY "Users can view own achievements"
  ON public.usuario_conquistas FOR SELECT TO authenticated
  USING (auth.uid() = usuario_id);
CREATE POLICY "Users can insert own achievements"
  ON public.usuario_conquistas FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = usuario_id);
CREATE POLICY "Users can update own achievements"
  ON public.usuario_conquistas FOR UPDATE TO authenticated
  USING (auth.uid() = usuario_id)
  WITH CHECK (auth.uid() = usuario_id);

-- ─────────────────────────────────────────────────────────────────────────
-- conquistas: catálogo das conquistas (título, meta, recompensa) -- mesmo
-- perfil de avatars/quiz_categories: leitura pública, escrita só de admin.
ALTER TABLE public.conquistas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read conquistas" ON public.conquistas;
DROP POLICY IF EXISTS "Admins can insert conquistas" ON public.conquistas;
DROP POLICY IF EXISTS "Admins can update conquistas" ON public.conquistas;
DROP POLICY IF EXISTS "Admins can delete conquistas" ON public.conquistas;
CREATE POLICY "Anyone can read conquistas"
  ON public.conquistas FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert conquistas"
  ON public.conquistas FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update conquistas"
  ON public.conquistas FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete conquistas"
  ON public.conquistas FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ─────────────────────────────────────────────────────────────────────────
-- game_settings: GameTab.tsx lê com select("*") sem filtro -- é catálogo
-- público mesmo (configurações do jogo), mesmo padrão acima.
ALTER TABLE public.game_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read game settings" ON public.game_settings;
DROP POLICY IF EXISTS "Admins can insert game settings" ON public.game_settings;
DROP POLICY IF EXISTS "Admins can update game settings" ON public.game_settings;
DROP POLICY IF EXISTS "Admins can delete game settings" ON public.game_settings;
CREATE POLICY "Anyone can read game settings"
  ON public.game_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert game settings"
  ON public.game_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update game settings"
  ON public.game_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete game settings"
  ON public.game_settings FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ─────────────────────────────────────────────────────────────────────────
-- quiz_rounds e keep_alive_log: não encontrei nenhuma referência a essas
-- duas no frontend nem nas Edge Functions -- parecem tabelas internas
-- (keep_alive_log muito provavelmente é usada por algum ping/cron pra
-- evitar o projeto Supabase pausar por inatividade). Como nada legítimo no
-- app precisa que o client acesse essas duas, ligo o RLS sem criar
-- nenhuma policy: fecha para todo mundo (inclusive o app), sem risco de
-- quebrar nada que já funciona hoje. Se depois descobrirmos que alguma
-- tela realmente precisa ler uma delas, é só adicionar a policy certa
-- nesse momento.
ALTER TABLE public.quiz_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keep_alive_log ENABLE ROW LEVEL SECURITY;
