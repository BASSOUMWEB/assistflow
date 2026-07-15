-- Cause du "LUNA salue sans prénom" pour les nouveaux comptes : authStore.signUp() insérait la
-- ligne profiles (first_name) côté client juste après supabase.auth.signUp() — mais quand la
-- confirmation d'email est activée (le cas ici), aucune session n'existe encore à ce moment-là.
-- L'insert partait donc avec le rôle anonyme, rejeté silencieusement par la policy RLS
-- (auth.uid() = id ne peut jamais correspondre sans JWT) — l'erreur n'était même pas vérifiée.
-- Résultat : aucune ligne profiles créée, first_name vide pour toujours pour ces comptes.
--
-- Fix standard Supabase : un trigger sur auth.users (security definer, contourne RLS par nature,
-- s'exécute immédiatement à la création du compte, indépendamment de toute session client) lit
-- le prénom/mode depuis les métadonnées passées à signUp({ options: { data: {...} } }).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, first_name, mode, trial_ends_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'mode', 'amie'),
    now() + interval '7 days'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

NOTIFY pgrst, 'reload schema';
