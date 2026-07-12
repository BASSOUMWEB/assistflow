-- BASSIL — agent de sécurité : journal des tentatives de connexion, événements suspects,
-- rapports quotidiens à LUNA, et liste des comptes bloqués.

-- Tentatives de connexion (succès et échecs), écrites avant même l'authentification.
create table if not exists public.login_attempts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
alter table public.login_attempts enable row level security;
drop policy if exists "Anyone can log a login attempt" on public.login_attempts;
create policy "Anyone can log a login attempt" on public.login_attempts
  for insert with check (true);

-- Événements de sécurité (tentative échouée, blocage automatique, rapport quotidien...).
create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('login_attempt', 'lockout', 'suspicious', 'daily_report')),
  severity text not null default 'info' check (severity in ('info', 'warning', 'high')),
  email text,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.security_events enable row level security;
drop policy if exists "Anyone can log a security event" on public.security_events;
create policy "Anyone can log a security event" on public.security_events
  for insert with check (true);

-- Rapports quotidiens générés par la fonction bassil-daily-report, lus par le dashboard (LUNA).
create table if not exists public.security_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null default current_date,
  summary text not null,
  events_count integer not null default 0,
  lockouts_count integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.security_reports enable row level security;
drop policy if exists "Authenticated users can read security reports" on public.security_reports;
create policy "Authenticated users can read security reports" on public.security_reports
  for select using (auth.role() = 'authenticated');

-- Comptes bloqués par BASSIL (insertion réservée au rôle service, contrôlée côté serveur).
create table if not exists public.blocked_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text not null,
  blocked_at timestamptz not null default now()
);
alter table public.blocked_users enable row level security;
drop policy if exists "Users can check their own block status" on public.blocked_users;
create policy "Users can check their own block status" on public.blocked_users
  for select using (auth.uid() = user_id);
