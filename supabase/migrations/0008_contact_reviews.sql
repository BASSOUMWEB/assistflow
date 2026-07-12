-- Formulaire de contact + avis clients.

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
drop policy if exists "Anyone can send a contact message" on public.contact_messages;
create policy "Anyone can send a contact message" on public.contact_messages
  for insert with check (true);
-- Pas de policy SELECT : lu uniquement via le SQL editor / dashboard Supabase par l'admin.

-- Avis clients : uniquement des utilisateurs authentifiés peuvent poster (sert de
-- vérification "vrai utilisateur"), mais tout le monde peut les lire (affichage public).
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  luna_response text,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
drop policy if exists "Anyone can read reviews" on public.reviews;
create policy "Anyone can read reviews" on public.reviews
  for select using (true);
drop policy if exists "Authenticated users manage own review" on public.reviews;
create policy "Authenticated users manage own review" on public.reviews
  for insert with check (auth.uid() = user_id);
drop policy if exists "Authenticated users update own review" on public.reviews;
create policy "Authenticated users update own review" on public.reviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Authenticated users delete own review" on public.reviews;
create policy "Authenticated users delete own review" on public.reviews
  for delete using (auth.uid() = user_id);
