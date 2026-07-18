-- Intégration TikTok (connexion OAuth + commentaires), même architecture que google_connections
-- (0005) : les tokens ne sont JAMAIS exposés au client, aucune policy RLS ne permet au navigateur
-- de les lire/écrire — seule une Edge Function via service_role peut le faire. Le client ne
-- connaît que le statut de connexion (has_tiktok_connection()) et les commentaires eux-mêmes
-- (tiktok_comments, RLS classique scopée à l'utilisateur).

create table if not exists public.tiktok_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tiktok_open_id text not null,
  tiktok_username text,
  access_token text not null,
  refresh_token text,
  scope text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tiktok_connections enable row level security;
-- Intentionnellement : aucune policy pour anon/authenticated, comme google_connections.

create or replace function public.has_tiktok_connection()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.tiktok_connections where user_id = auth.uid());
$$;
grant execute on function public.has_tiktok_connection() to authenticated;

-- Commentaires synchronisés depuis les vidéos TikTok autorisées (celles de l'utilisateur
-- connecté) — écrits uniquement par l'Edge Function tiktok-sync-comments (service_role),
-- lisibles par leur propriétaire comme n'importe quelle autre donnée personnelle du site.
create table if not exists public.tiktok_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id text not null,
  comment_id text not null,
  author_username text,
  text text not null,
  posted_at timestamptz,
  fetched_at timestamptz not null default now(),
  unique (user_id, comment_id)
);
alter table public.tiktok_comments enable row level security;
drop policy if exists "Users can view own tiktok comments" on public.tiktok_comments;
create policy "Users can view own tiktok comments" on public.tiktok_comments
  for select using (auth.uid() = user_id);
create index if not exists tiktok_comments_user_idx on public.tiktok_comments (user_id, posted_at desc);

NOTIFY pgrst, 'reload schema';
