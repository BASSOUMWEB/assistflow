-- Essai gratuit, onboarding, newsletter et tableau de bord admin.

alter table public.profiles add column if not exists trial_ends_at timestamptz;
alter table public.profiles add column if not exists onboarding_completed boolean not null default false;

-- ---------- Newsletter ----------
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
drop policy if exists "Anyone can subscribe" on public.newsletter_subscribers;
create policy "Anyone can subscribe" on public.newsletter_subscribers
  for insert with check (true);
-- Intentionnellement pas de policy SELECT : les emails collectés ne sont lisibles que par
-- l'admin (via admin_site_stats) ou le rôle service_role, jamais directement par le client.

-- ---------- Admin (assistflow@gmail.com uniquement) ----------
-- L'email admin est vérifié côté base (auth.email()), jamais via un simple flag client
-- falsifiable : même si quelqu'un contourne la redirection de la page /admin, ces fonctions
-- renvoient une erreur pour tout autre compte.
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
