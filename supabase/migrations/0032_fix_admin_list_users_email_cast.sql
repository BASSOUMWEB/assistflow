-- "structure of query does not match function result type" : auth.users.email est de type
-- character varying (varchar), mais admin_list_users() déclare sa colonne email en text — cast
-- explicite nécessaire (le mode de vérification stricte de "returns table" ne fait pas la
-- conversion varchar -> text automatiquement, contrairement à un simple select isolé).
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
    select p.id, p.first_name, p.mode, u.email::text, p.created_at, p.trial_ends_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.created_at desc;
end;
$$;
