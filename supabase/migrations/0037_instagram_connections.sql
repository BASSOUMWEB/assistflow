-- Intégration Instagram (connexion OAuth + commentaires), même architecture que
-- tiktok_connections (0035) : les tokens ne sont JAMAIS exposés au client, aucune policy RLS ne
-- permet au navigateur de les lire/écrire — seule une Edge Function via service_role peut le
-- faire. Le client ne connaît que le statut de connexion (has_instagram_connection()) et les
-- commentaires eux-mêmes (instagram_comments, RLS classique scopée à l'utilisateur).
--
-- Utilise "Instagram API with Instagram Login" (comptes Business/Creator, sans page Facebook
-- liée requise) : scopes instagram_business_basic + instagram_business_manage_comments.

create table if not exists public.instagram_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  instagram_user_id text not null,
  instagram_username text,
  access_token text not null,
  scope text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.instagram_connections enable row level security;
-- Intentionnellement : aucune policy pour anon/authenticated, comme tiktok_connections.

create or replace function public.has_instagram_connection()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.instagram_connections where user_id = auth.uid());
$$;
grant execute on function public.has_instagram_connection() to authenticated;

-- Commentaires synchronisés depuis les posts Instagram autorisés — écrits uniquement par
-- l'Edge Function instagram-sync-comments (service_role), lisibles/répondables par leur
-- propriétaire comme n'importe quelle autre donnée personnelle du site.
create table if not exists public.instagram_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  media_id text not null,
  comment_id text not null,
  author_username text,
  text text not null,
  posted_at timestamptz,
  fetched_at timestamptz not null default now(),
  replied boolean not null default false,
  reply_text text,
  replied_at timestamptz,
  unique (user_id, comment_id)
);
alter table public.instagram_comments enable row level security;
drop policy if exists "Users can view own instagram comments" on public.instagram_comments;
create policy "Users can view own instagram comments" on public.instagram_comments
  for select using (auth.uid() = user_id);
drop policy if exists "Users can update own instagram comments" on public.instagram_comments;
create policy "Users can update own instagram comments" on public.instagram_comments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists instagram_comments_user_idx on public.instagram_comments (user_id, posted_at desc);

NOTIFY pgrst, 'reload schema';
