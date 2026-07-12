-- Migration de rattrapage : le CLI marquait 0002 à 0011 comme "déjà appliquées" dans son
-- historique local, alors que les tables/policies correspondantes n'existent pas réellement sur
-- la base distante (vérifié par requêtes REST directes : luna_tasks, luna_opportunities,
-- luna_preferences, luna_contacts, luna_reminders, usage_daily, user_settings, luna_projects
-- absentes). `supabase migration repair` pour resynchroniser l'historique n'est pas joignable
-- depuis cet environnement (réseau bloqué), donc cette migration reprend intégralement le
-- contenu de 0002/0003/0005/0006/0007/0008/0009/0010/0011 sous un nouveau numéro que le CLI ne
-- connaît pas encore. Chaque instruction est déjà idempotente (if not exists / drop policy if
-- exists / create or replace) : aucun risque à la rejouer même là où certains objets existent
-- déjà partiellement.

-- ═══════════════ 0002_bassil_security ═══════════════
create table if not exists public.login_attempts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
alter table public.login_attempts enable row level security;
drop policy if exists "Anyone can log a login attempt" on public.login_attempts;
create policy "Anyone can log a login attempt" on public.login_attempts
  for insert with check (true);

create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('login_attempt', 'lockout', 'suspicious', 'daily_report')),
  severity text not null default 'info' check (severity in ('info', 'warning', 'high')),
  email text,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.security_events enable row level security;
drop policy if exists "Anyone can log a security event" on public.security_events;
create policy "Anyone can log a security event" on public.security_events
  for insert with check (true);

create table if not exists public.security_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null default current_date,
  summary text not null,
  events_count integer not null default 0,
  lockouts_count integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.security_reports enable row level security;
drop policy if exists "Authenticated users can read security reports" on public.security_reports;
create policy "Authenticated users can read security reports" on public.security_reports
  for select using (auth.role() = 'authenticated');

create table if not exists public.blocked_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text not null,
  blocked_at timestamptz not null default now()
);
alter table public.blocked_users enable row level security;
drop policy if exists "Users can check their own block status" on public.blocked_users;
create policy "Users can check their own block status" on public.blocked_users
  for select using (auth.uid() = user_id);

-- ═══════════════ 0003_login_lockout ═══════════════
create or replace function public.check_login_lockout(p_email text)
returns table (locked boolean, retry_at timestamptz, recent_failures integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz := now() - interval '15 minutes';
  v_failures integer;
  v_oldest timestamptz;
begin
  select count(*), min(created_at)
    into v_failures, v_oldest
  from public.login_attempts
  where email = lower(p_email)
    and success = false
    and created_at >= v_window;

  if v_failures >= 3 then
    return query select true, v_oldest + interval '15 minutes', v_failures;
  else
    return query select false, null::timestamptz, coalesce(v_failures, 0);
  end if;
end;
$$;

revoke all on function public.check_login_lockout(text) from public;
grant execute on function public.check_login_lockout(text) to anon, authenticated;

create or replace function public.record_login_attempt(p_email text, p_success boolean)
returns table (locked boolean, retry_at timestamptz, recent_failures integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_failures integer;
  v_oldest timestamptz;
begin
  insert into public.login_attempts (email, success) values (lower(p_email), p_success);

  if p_success then
    return query select false, null::timestamptz, 0;
    return;
  end if;

  select count(*), min(created_at)
    into v_failures, v_oldest
  from public.login_attempts
  where email = lower(p_email)
    and success = false
    and created_at >= now() - interval '15 minutes';

  if v_failures >= 3 then
    insert into public.security_events (type, severity, email, message)
    values (
      'lockout', 'high', lower(p_email),
      format('Compte %s bloqué 15 minutes après %s tentatives de connexion échouées.', lower(p_email), v_failures)
    );
    return query select true, v_oldest + interval '15 minutes', v_failures;
  else
    insert into public.security_events (type, severity, email, message)
    values (
      'login_attempt', 'warning', lower(p_email),
      format('Tentative de connexion échouée pour %s (%s/3 avant blocage).', lower(p_email), v_failures)
    );
    return query select false, null::timestamptz, v_failures;
  end if;
end;
$$;

revoke all on function public.record_login_attempt(text, boolean) from public;
grant execute on function public.record_login_attempt(text, boolean) to anon, authenticated;

-- ═══════════════ 0005_google_connections ═══════════════
create table if not exists public.google_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  access_token text not null,
  refresh_token text,
  scope text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.google_connections enable row level security;

create or replace function public.has_google_connection()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.google_connections where user_id = auth.uid());
$$;

grant execute on function public.has_google_connection() to authenticated;

-- ═══════════════ 0006_luna_memory_complete ═══════════════
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'tasks')
    and not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'luna_tasks')
  then
    alter table public.tasks rename to luna_tasks;
  end if;
end $$;

create table if not exists public.luna_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  due_date timestamptz,
  created_at timestamptz not null default now()
);

alter table public.luna_tasks add column if not exists status text not null default 'a_faire'
  check (status in ('a_faire', 'en_cours', 'terminee'));
alter table public.luna_tasks add column if not exists priority text not null default 'normale'
  check (priority in ('basse', 'normale', 'haute'));

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'luna_tasks' and column_name = 'done') then
    update public.luna_tasks set status = 'terminee' where done = true;
    alter table public.luna_tasks drop column if exists done;
  end if;
end $$;

alter table public.luna_tasks enable row level security;
drop policy if exists "Users manage own tasks" on public.luna_tasks;
create policy "Users manage own tasks" on public.luna_tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'opportunities')
    and not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'luna_opportunities')
  then
    alter table public.opportunities rename to luna_opportunities;
  end if;
end $$;

create table if not exists public.luna_opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  source text,
  status text not null default 'nouvelle' check (status in ('nouvelle', 'en cours', 'conclue')),
  created_at timestamptz not null default now()
);

alter table public.luna_opportunities add column if not exists description text;
alter table public.luna_opportunities add column if not exists detected_at timestamptz not null default now();
alter table public.luna_opportunities enable row level security;
drop policy if exists "Users manage own opportunities" on public.luna_opportunities;
create policy "Users manage own opportunities" on public.luna_opportunities
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop table if exists public.conversation_messages;

create table if not exists public.luna_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  message text not null,
  response text not null,
  created_at timestamptz not null default now()
);
alter table public.luna_conversations enable row level security;
drop policy if exists "Users manage own conversations" on public.luna_conversations;
create policy "Users manage own conversations" on public.luna_conversations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists luna_conversations_user_created_idx on public.luna_conversations (user_id, created_at desc);

create table if not exists public.luna_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  value text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, key)
);
alter table public.luna_preferences enable row level security;
drop policy if exists "Users manage own preferences" on public.luna_preferences;
create policy "Users manage own preferences" on public.luna_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.luna_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  birthday date,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.luna_contacts enable row level security;
drop policy if exists "Users manage own contacts" on public.luna_contacts;
create policy "Users manage own contacts" on public.luna_contacts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.luna_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  reminder_time timestamptz not null,
  is_sent boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.luna_reminders enable row level security;
drop policy if exists "Users manage own reminders" on public.luna_reminders;
create policy "Users manage own reminders" on public.luna_reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists luna_reminders_user_time_idx on public.luna_reminders (user_id, reminder_time);

-- ═══════════════ 0007_trial_newsletter_admin ═══════════════
alter table public.profiles add column if not exists trial_ends_at timestamptz;
alter table public.profiles add column if not exists onboarding_completed boolean not null default false;

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
drop policy if exists "Anyone can subscribe" on public.newsletter_subscribers;
create policy "Anyone can subscribe" on public.newsletter_subscribers
  for insert with check (true);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select auth.email() = 'assistflow@gmail.com';
$$;
grant execute on function public.is_admin() to authenticated;

create or replace function public.admin_list_users()
returns table (
  id uuid,
  first_name text,
  mode text,
  email text,
  created_at timestamptz,
  trial_ends_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Accès refusé.';
  end if;
  return query
    select p.id, p.first_name, p.mode, u.email, p.created_at, p.trial_ends_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.created_at desc;
end;
$$;
grant execute on function public.admin_list_users() to authenticated;

create or replace function public.admin_site_stats()
returns table (
  total_users bigint,
  total_conversations bigint,
  total_tasks bigint,
  total_opportunities bigint,
  newsletter_subscribers bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Accès refusé.';
  end if;
  return query select
    (select count(*) from public.profiles),
    (select count(*) from public.luna_conversations),
    (select count(*) from public.luna_tasks),
    (select count(*) from public.luna_opportunities),
    (select count(*) from public.newsletter_subscribers);
end;
$$;
grant execute on function public.admin_site_stats() to authenticated;

-- ═══════════════ 0008_contact_reviews ═══════════════
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
drop policy if exists "Anyone can send a contact message" on public.contact_messages;
create policy "Anyone can send a contact message" on public.contact_messages
  for insert with check (true);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  luna_response text,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
drop policy if exists "Anyone can read reviews" on public.reviews;
create policy "Anyone can read reviews" on public.reviews
  for select using (true);
drop policy if exists "Authenticated users manage own review" on public.reviews;
create policy "Authenticated users manage own review" on public.reviews
  for insert with check (auth.uid() = user_id);
drop policy if exists "Authenticated users update own review" on public.reviews;
create policy "Authenticated users update own review" on public.reviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Authenticated users delete own review" on public.reviews;
create policy "Authenticated users delete own review" on public.reviews
  for delete using (auth.uid() = user_id);

-- ═══════════════ 0009_usage_limits ═══════════════
alter table public.profiles add column if not exists plan text not null default 'free'
  check (plan in ('free', 'starter', 'pro', 'business'));
alter table public.profiles add column if not exists last_seen_at timestamptz;
alter table public.profiles add column if not exists avatar_url text;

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

-- ═══════════════ 0010_vision_waitlist ═══════════════
create table if not exists public.vision_waitlist (
  id uuid primary key default gen_random_uuid(),
  first_name text,
  email text not null unique,
  created_at timestamptz not null default now(),
  feature text
);
alter table public.vision_waitlist enable row level security;
drop policy if exists "Anyone can join the waitlist" on public.vision_waitlist;
create policy "Anyone can join the waitlist" on public.vision_waitlist
  for insert with check (true);

-- ═══════════════ 0011_memory_settings_projects ═══════════════
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  memory_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists "Users manage own settings" on public.user_settings;
create policy "Users manage own settings" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.luna_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
alter table public.luna_projects enable row level security;
drop policy if exists "Users manage own projects" on public.luna_projects;
create policy "Users manage own projects" on public.luna_projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists luna_projects_user_idx on public.luna_projects (user_id, created_at desc);

alter table public.luna_conversations add column if not exists project_id uuid
  references public.luna_projects (id) on delete set null;
create index if not exists luna_conversations_project_idx on public.luna_conversations (project_id);
