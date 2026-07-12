-- Journal des incidents techniques (échecs de luna-chat) + trace des emails d'alerte déjà
-- envoyés, pour la règle anti-spam (1 email maximum par heure). Table purement interne :
-- RLS activé sans aucune policy = personne n'y a accès via l'API publique (anon/authenticated),
-- seule la clé service_role (utilisée uniquement côté Edge Function, jamais exposée au client)
-- peut la lire ou l'écrire, puisqu'elle contourne RLS par nature.

create table if not exists public.system_alerts (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.system_alerts enable row level security;
create index if not exists system_alerts_type_created_idx on public.system_alerts (type, created_at desc);

NOTIFY pgrst, 'reload schema';
