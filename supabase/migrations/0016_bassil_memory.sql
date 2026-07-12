-- Mémoire propre à BASSIL, totalement séparée de celle de LUNA (luna_memory/luna_conversations).
-- Étanchéité assurée au niveau RLS (chacun ne voit que ses propres lignes) ET au niveau
-- applicatif : l'Edge Function ne lit/écrit jamais bassil_memories depuis le chemin LUNA, ni
-- luna_memory depuis le chemin BASSIL.

create table if not exists public.bassil_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  memory text not null,
  category text not null default 'support' check (category in ('support', 'preferences', 'securite')),
  created_at timestamptz not null default now()
);
alter table public.bassil_memories enable row level security;
drop policy if exists "Users manage own bassil memories" on public.bassil_memories;
create policy "Users manage own bassil memories" on public.bassil_memories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists bassil_memories_user_created_idx on public.bassil_memories (user_id, created_at desc);

create table if not exists public.bassil_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.bassil_conversations enable row level security;
drop policy if exists "Users manage own bassil conversations" on public.bassil_conversations;
create policy "Users manage own bassil conversations" on public.bassil_conversations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists bassil_conversations_user_created_idx on public.bassil_conversations (user_id, created_at desc);

NOTIFY pgrst, 'reload schema';
