-- Préparation de l'intégration Gmail + Google Calendar. Les tokens OAuth ne sont JAMAIS
-- exposés au client : aucune policy RLS n'autorise le navigateur à lire/écrire cette table.
-- Seule une Edge Function utilisant la clé service_role pourra y écrire (échange du code
-- OAuth, refresh des tokens) et lire (pour appeler les API Gmail/Calendar en son nom).
-- Le client ne peut connaître que le statut de connexion via has_google_connection().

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
-- Intentionnellement : aucune policy pour anon/authenticated. Seul service_role (qui
-- bypass RLS) peut lire/écrire, depuis une Edge Function dédiée à déployer une fois les
-- identifiants OAuth Google Cloud Console disponibles.

create or replace function public.has_google_connection()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.google_connections where user_id = auth.uid());
$$;

grant execute on function public.has_google_connection() to authenticated;
