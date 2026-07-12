-- Mode de personnalité actif de LUNA (Amie / Business), choisi à l'inscription (profiles.mode)
-- mais désormais modifiable à tout moment depuis /luna, persisté ici.
alter table public.user_settings
  add column if not exists luna_mode text not null default 'amie';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_settings_luna_mode_check'
  ) then
    alter table public.user_settings
      add constraint user_settings_luna_mode_check check (luna_mode in ('amie', 'business'));
  end if;
end $$;

notify pgrst, 'reload schema';
