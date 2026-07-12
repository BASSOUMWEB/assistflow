-- Les tables des migrations 0006-0011 existent bel et bien dans Postgres (confirmé par
-- "already exists, skipping" lors du push de 0013), mais l'API REST (PostgREST) renvoyait
-- "Could not find the table ... in the schema cache" — son cache de schéma n'avait jamais été
-- notifié de leur création. NOTIFY force ce rechargement immédiatement.
NOTIFY pgrst, 'reload schema';
