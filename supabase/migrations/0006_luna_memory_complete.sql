-- Mémoire complète de LUNA. Consolide plutôt que duplique : les tables déjà utilisées par le
-- dashboard (tasks, opportunities) sont renommées/étendues au lieu de créer des doublons
-- luna_tasks/luna_opportunities parallèles, qui auraient fait diverger les données affichées
-- dans le dashboard de celles vues par LUNA — exactement le genre de bug demandé à éviter.
-- conversation_messages (créée en 0004, forme role/content) est remplacée par luna_conversations
-- (forme message/response) pour correspondre au schéma explicitement demandé.

-- ---------- luna_tasks (remplace tasks) ----------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'tasks')
    and not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'luna_tasks')
  then
    alter table public.tasks rename to luna_tasks;
  end if;
end $$;

alter table public.luna_tasks add column if not exists status text not null default 'a_faire'
  check (status in ('a_faire', 'en_cours', 'terminee'));
alter table public.luna_tasks add column if not exists priority text not null default 'normale'
  check (priority in ('basse', 'normale', 'haute'));

update public.luna_tasks set status = 'terminee' where done = true;
alter table public.luna_tasks drop column if exists done;

-- ---------- luna_opportunities (remplace opportunities) ----------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'opportunities')
    and not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'luna_opportunities')
  then
    alter table public.opportunities rename to luna_opportunities;
  end if;
end $$;

alter table public.luna_opportunities add column if not exists description text;
alter table public.luna_opportunities add column if not exists detected_at timestamptz not null default now();

-- ---------- luna_conversations (remplace conversation_messages) ----------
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

-- ---------- luna_preferences (nouveau : clé/valeur, ex. langue, heure de réveil) ----------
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

-- ---------- luna_contacts (nouveau) ----------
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

-- ---------- luna_reminders (nouveau : rappels ponctuels, distincts des rendez-vous) ----------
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

-- luna_memory existe déjà (0004_luna_memory.sql) avec exactement le schéma demandé
-- (id, user_id, category, content, created_at) — rien à changer ici.
