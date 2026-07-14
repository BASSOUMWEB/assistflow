-- Deux comptes admin : aiassistflow@gmail.com (déjà admin) + bassoumhawa144@gmail.com (ajouté).
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select auth.email() in ('aiassistflow@gmail.com', 'bassoumhawa144@gmail.com');
$$;
