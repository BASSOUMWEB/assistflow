-- Fait correspondre is_admin() à l'email réel du compte utilisé pour se connecter à ASSISTFLOW.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select auth.email() = 'aiassistflow@gmail.com';
$$;
