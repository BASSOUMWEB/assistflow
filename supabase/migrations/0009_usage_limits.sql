-- Limites d'utilisation par plan (messages/recherches/tâches par jour), suivi de présence,
-- et bucket de stockage pour les photos de profil.

alter table public.profiles add column if not exists plan text not null default 'free'
  check (plan in ('free', 'starter', 'pro', 'business'));
alter table public.profiles add column if not exists last_seen_at timestamptz;
alter table public.profiles add column if not exists avatar_url text;

-- Une ligne par utilisateur et par jour : le "reset à minuit" est gratuit, une nouvelle
-- journée = une nouvelle ligne, pas besoin de tâche planifiée pour remettre les compteurs à zéro.
create table if not exists public.usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null default current_date,
  messages_count integer not null default 0,
  searches_count integer not null default 0,
  tasks_count integer not null default 0,
  primary key (user_id, usage_date)
);
alter table public.usage_daily enable row level security;
drop policy if exists "Users can read own usage" on public.usage_daily;
create policy "Users can read own usage" on public.usage_daily
  for select using (auth.uid() = user_id);
-- Pas de policy insert/update client : uniquement via check_and_increment_usage (SECURITY
-- DEFINER), pour empêcher un utilisateur de remettre ses propres compteurs à zéro.

create or replace function public.limit_for(p_plan text, p_kind text)
returns integer
language sql
immutable
as $$
  select case p_kind
    when 'messages' then case p_plan when 'free' then 20 when 'starter' then 100 else null end
    when 'searches' then case p_plan when 'free' then 5 when 'starter' then 20 else null end
    when 'tasks' then case p_plan when 'free' then 3 else null end
  end;
$$;

create or replace function public.check_and_increment_usage(p_kind text)
returns table (allowed boolean, count integer, limit_value integer, plan text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_limit integer;
  v_count integer;
begin
  select coalesce(p.plan, 'free') into v_plan from public.profiles p where p.id = auth.uid();
  v_limit := public.limit_for(v_plan, p_kind);

  insert into public.usage_daily (user_id, usage_date)
  values (auth.uid(), current_date)
  on conflict (user_id, usage_date) do nothing;

  select case p_kind
    when 'messages' then u.messages_count
    when 'searches' then u.searches_count
    when 'tasks' then u.tasks_count
  end into v_count
  from public.usage_daily u
  where u.user_id = auth.uid() and u.usage_date = current_date;

  if v_limit is not null and v_count >= v_limit then
    return query select false, v_count, v_limit, v_plan;
    return;
  end if;

  update public.usage_daily
  set messages_count = messages_count + case when p_kind = 'messages' then 1 else 0 end,
      searches_count = searches_count + case when p_kind = 'searches' then 1 else 0 end,
      tasks_count = tasks_count + case when p_kind = 'tasks' then 1 else 0 end
  where user_id = auth.uid() and usage_date = current_date;

  return query select true, v_count + 1, v_limit, v_plan;
end;
$$;
revoke all on function public.check_and_increment_usage(text) from public;
grant execute on function public.check_and_increment_usage(text) to authenticated;

create or replace function public.get_usage_today()
returns table (
  plan text,
  messages_count integer, messages_limit integer,
  searches_count integer, searches_limit integer,
  tasks_count integer, tasks_limit integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
begin
  select coalesce(p.plan, 'free') into v_plan from public.profiles p where p.id = auth.uid();
  return query
  select
    v_plan,
    coalesce(u.messages_count, 0), public.limit_for(v_plan, 'messages'),
    coalesce(u.searches_count, 0), public.limit_for(v_plan, 'searches'),
    coalesce(u.tasks_count, 0), public.limit_for(v_plan, 'tasks')
  from (select 1) as dummy
  left join public.usage_daily u on u.user_id = auth.uid() and u.usage_date = current_date;
end;
$$;
grant execute on function public.get_usage_today() to authenticated;

-- Applique la limite de tâches quel que soit le chemin d'insertion (page Tâches ou LUNA).
create or replace function public.enforce_task_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result record;
begin
  select * into v_result from public.check_and_increment_usage('tasks');
  if not v_result.allowed then
    raise exception 'DAILY_LIMIT_REACHED:tasks:%:%', v_result.count, v_result.limit_value;
  end if;
  return new;
end;
$$;

drop trigger if exists luna_tasks_limit_trigger on public.luna_tasks;
create trigger luna_tasks_limit_trigger
  before insert on public.luna_tasks
  for each row execute function public.enforce_task_limit();

-- ---------- Photos de profil ----------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Avatar images are publicly readable" on storage.objects
  for select using (bucket_id = 'avatars');
drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar" on storage.objects
  for insert with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar" on storage.objects
  for update using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar" on storage.objects
  for delete using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
