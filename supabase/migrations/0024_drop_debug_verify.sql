-- Nettoyage : supprime la table de vérification temporaire créée par 0022, plus nécessaire
-- maintenant que le résultat a été lu (0 orphelin restant, backfill confirmé en direct).
drop table if exists public._debug_verify_0021;

NOTIFY pgrst, 'reload schema';
