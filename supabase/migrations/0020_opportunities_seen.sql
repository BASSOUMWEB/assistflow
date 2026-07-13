-- Ajout additif à luna_opportunities (table déjà existante et utilisée par la page manuelle
-- "Opportunités" du dashboard) : une colonne "seen" pour distinguer les opportunités détectées
-- par LUNA que l'utilisateur n'a pas encore consultées, sans rien casser des lignes existantes
-- (default false, colonne nullable-safe, aucune contrainte sur les lignes déjà en base).

alter table public.luna_opportunities add column if not exists seen boolean not null default false;

NOTIFY pgrst, 'reload schema';
