-- Limite de messages/jour du plan gratuit ('free') : 20 -> 30. Les autres limites (recherches,
-- tâches, plan starter) restent inchangées.
create or replace function public.limit_for(p_plan text, p_kind text)
returns integer
language sql
immutable
as $$
  select case p_kind
    when 'messages' then case p_plan when 'free' then 30 when 'starter' then 100 else null end
    when 'searches' then case p_plan when 'free' then 5 when 'starter' then 20 else null end
    when 'tasks' then case p_plan when 'free' then 3 else null end
  end;
$$;
