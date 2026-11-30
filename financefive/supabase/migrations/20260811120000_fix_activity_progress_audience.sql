-- Corrige get_activity_progress: total_questoes contava perguntas de quiz_questions
-- de TODOS os públicos (adulto + menor), mas o app só exibe as perguntas do público
-- do usuário (audience_param) + 'geral' (ver startRound em GameTab.tsx). Isso fazia
-- respondidas_certo nunca alcançar total_questoes em categorias com conteúdo restrito
-- a outro público, prendendo a trilha na mesma atividade para sempre.
drop function if exists public.get_activity_progress(uuid);

create or replace function public.get_activity_progress(user_id_param uuid, audience_param text)
returns table(category_id uuid, name text, order_index integer, activity_type text, total_questoes integer, respondidas_certo integer)
language sql
stable
as $function$
  select
    c.id,
    c.name,
    c.order_index,
    c.activity_type,
    (
      select count(*) from quiz_questions q
      where q.category_id = c.id and q.answer_type != 'matching' and q.is_active
        and q.audience in (audience_param, 'geral')
    ) + (
      select count(*) from quiz_palavra p where p.category_id = c.id
    ) + (
      case when exists (
        select 1 from quiz_questions q
        where q.category_id = c.id and q.answer_type = 'matching' and q.is_active
          and q.audience in (audience_param, 'geral')
      ) then 1 else 0 end
    ) as total_questoes,
    (
      select count(distinct a.question_id) from quiz_user_answers a
      join quiz_questions q on q.id = a.question_id
      where a.user_id = user_id_param and a.is_correct
        and q.category_id = c.id and q.answer_type != 'matching' and q.is_active
        and q.audience in (audience_param, 'geral')
    ) + (
      select count(distinct a.question_id) from quiz_palavra_user_answers a
      join quiz_palavra p on p.id = a.question_id
      where a.user_id = user_id_param and a.is_correct and p.category_id = c.id
    ) + (
      case when exists (
        select 1 from quiz_user_answers a
        join quiz_questions q on q.id = a.question_id
        where a.user_id = user_id_param and a.is_correct
          and q.category_id = c.id and q.answer_type = 'matching' and q.is_active
          and q.audience in (audience_param, 'geral')
      ) then 1 else 0 end
    ) as respondidas_certo
  from quiz_categories c
  where c.is_active
  order by c.order_index nulls last;
$function$;

grant execute on function public.get_activity_progress(uuid, text) to anon, authenticated, service_role, postgres;
