-- Historique des conversations LUNA, façon ChatGPT/Claude : chaque conversation ("chat") a un
-- titre et regroupe des échanges dans luna_conversations. La mémoire (luna_memory) reste
-- globale à l'utilisateur, indépendante du chat — changer de conversation ne fait pas oublier
-- LUNA qui vous êtes, seul le fil de discussion visible change.

create table if not exists public.luna_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Nouvelle conversation',
  created_at timestamptz not null default now()
);
alter table public.luna_chats enable row level security;
drop policy if exists "Users manage own chats" on public.luna_chats;
create policy "Users manage own chats" on public.luna_chats
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists luna_chats_user_created_idx on public.luna_chats (user_id, created_at desc);

alter table public.luna_conversations add column if not exists chat_id uuid
  references public.luna_chats (id) on delete cascade;
create index if not exists luna_conversations_chat_idx on public.luna_conversations (chat_id);

NOTIFY pgrst, 'reload schema';
