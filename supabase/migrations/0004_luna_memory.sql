-- Mémoire de LUNA : faits durables (préférences, objectifs, habitudes) que LUNA retient
-- d'une conversation à l'autre, et historique des conversations pour qu'elle s'en souvienne
-- après un rafraîchissement de page / une nouvelle session.

create table if not exists public.luna_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('preference', 'goal', 'fact', 'habit')),
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.luna_memory enable row level security;
drop policy if exists "Users manage own memory" on public.luna_memory;
create policy "Users manage own memory" on public.luna_memory
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists luna_memory_user_created_idx on public.luna_memory (user_id, created_at desc);

create table if not exists public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.conversation_messages enable row level security;
drop policy if exists "Users manage own conversation" on public.conversation_messages;
create policy "Users manage own conversation" on public.conversation_messages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists conversation_messages_user_created_idx on public.conversation_messages (user_id, created_at desc);
