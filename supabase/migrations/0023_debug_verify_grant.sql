-- RLS activée par défaut sur les nouvelles tables de ce projet : la table de vérification 0022
-- existe mais renvoie 0 ligne à la clé anon. Correctif temporaire, juste pour lire le résultat.
alter table public._debug_verify_0021 disable row level security;
grant select on public._debug_verify_0021 to anon;

NOTIFY pgrst, 'reload schema';
