-- Réglage mémoire de LUNA (on/off par utilisateur) + projets (façon "Projets" de Claude) :
-- chaque conversation peut être rattachée à un projet, dont le nom/description sont injectés
-- dans le contexte système côté Edge Function pour que LUNA sache sur quoi on travaille.

-- ---------- user_settings ----------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  memory_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists "Users manage own settings" on public.user_settings;
create policy "Users manage own settings" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- luna_projects ----------
create table if not exists public.luna_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
alter table public.luna_projects enable row level security;
drop policy if exists "Users manage own projects" on public.luna_projects;
create policy "Users manage own projects" on public.luna_projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists luna_projects_user_idx on public.luna_projects (user_id, created_at desc);

-- ---------- luna_conversations.project_id (nouveau : rattache une conversation à un projet) ----------
alter table public.luna_conversations add column if not exists project_id uuid
  references public.luna_projects (id) on delete set null;
create index if not exists luna_conversations_project_idx on public.luna_conversations (project_id);
