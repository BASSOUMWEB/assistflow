-- Mémoire d'apprentissage GLOBALE de LUNA : quand un utilisateur la corrige sur un fait général
-- (jamais personnel), la correction est proposée pour profiter à TOUS les utilisateurs, mais
-- seulement après validation manuelle de l'admin — jamais utilisée automatiquement.

create table if not exists public.luna_lessons (
  id uuid primary key default gen_random_uuid(),
  correction_text text not null,
  contexte text,
  statut text not null default 'en_attente' check (statut in ('en_attente', 'validee', 'rejetee')),
  created_at timestamptz not null default now()
);
alter table public.luna_lessons enable row level security;
-- Intentionnellement AUCUNE policy client : l'écriture se fait depuis l'Edge Function luna-chat
-- via la clé service_role (bypass RLS, comme system_alerts), la lecture/validation uniquement via
-- les fonctions admin_* ci-dessous (security definer, vérifient is_admin() côté serveur) — jamais
-- d'accès direct par un utilisateur normal, même via l'API REST.

create or replace function public.admin_list_lessons()
returns table (
  id uuid,
  correction_text text,
  contexte text,
  statut text,
  created_at timestamptz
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
    select l.id, l.correction_text, l.contexte, l.statut, l.created_at
    from public.luna_lessons l
    order by l.created_at desc;
end;
$$;
grant execute on function public.admin_list_lessons() to authenticated;

create or replace function public.admin_review_lesson(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Accès refusé.';
  end if;
  if p_status not in ('validee', 'rejetee') then
    raise exception 'Statut invalide.';
  end if;
  update public.luna_lessons set statut = p_status where id = p_id;
end;
$$;
grant execute on function public.admin_review_lesson(uuid, text) to authenticated;

NOTIFY pgrst, 'reload schema';
