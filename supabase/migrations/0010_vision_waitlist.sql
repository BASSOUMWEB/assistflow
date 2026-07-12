-- Liste d'attente pour le futur module LUNA VISION (maison connectée).

create table if not exists public.vision_waitlist (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  email text not null unique,
  created_at timestamptz not null default now()
);
alter table public.vision_waitlist enable row level security;
drop policy if exists "Anyone can join the waitlist" on public.vision_waitlist;
create policy "Anyone can join the waitlist" on public.vision_waitlist
  for insert with check (true);
-- Pas de policy SELECT : la liste n'est lisible que via le SQL editor / dashboard Supabase.
