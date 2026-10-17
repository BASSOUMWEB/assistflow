-- Intégration Telegram : chaque utilisateur Telegram (identifié par son chat_id, pas de compte
-- ASSISTFLOW) a sa propre conversation et sa propre mémoire, entièrement séparées des comptes du
-- site. Aucune policy RLS pour anon/authenticated — ces tables ne sont accessibles que via
-- service_role, depuis l'Edge Function telegram-bot (même posture que tiktok_connections /
-- instagram_connections : pas de JWT Supabase pour un utilisateur Telegram, donc pas de RLS
-- possible côté client de toute façon).
create table if not exists public.telegram_conversations (
  id uuid primary key default gen_random_uuid(),
  chat_id text not null,
  message text not null,
  response text not null,
  created_at timestamptz not null default now()
);
alter table public.telegram_conversations enable row level security;
create index if not exists telegram_conversations_chat_idx on public.telegram_conversations (chat_id, created_at desc);

create table if not exists public.telegram_memory (
  id uuid primary key default gen_random_uuid(),
  chat_id text not null,
  category text not null check (category in ('preference', 'goal', 'fact', 'habit')),
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.telegram_memory enable row level security;
create index if not exists telegram_memory_chat_idx on public.telegram_memory (chat_id, created_at desc);

-- Petite fiche par utilisateur Telegram : prénom (si donné en conversation) + dernière activité,
-- pour un accueil "bon retour" comme sur le site.
create table if not exists public.telegram_users (
  chat_id text primary key,
  first_name text,
  username text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.telegram_users enable row level security;

NOTIFY pgrst, 'reload schema';
