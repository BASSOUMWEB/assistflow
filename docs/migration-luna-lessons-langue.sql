-- ============================================================================================
-- BROUILLON — NE PAS APPLIQUER avant :
--   1. d'avoir exporté tes données (voir docs/exporter-donnees-supabase.md),
--   2. d'avoir relu ce fichier,
--   3. de me donner ton accord.
-- Ce fichier est volontairement dans docs/ et PAS dans supabase/migrations/ : ainsi un
-- `supabase db push` ne peut pas l'appliquer par accident. Quand tu seras prêt, il sera copié
-- sous le nom supabase/migrations/0041_luna_lessons_langue.sql.
--
-- Il ne fait que des AJOUTS. Aucun DROP, aucun DELETE, aucun UPDATE : les lignes existantes de
-- luna_lessons ne sont pas modifiées.
-- ============================================================================================

-- 1) Deux colonnes, nullables, avec une valeur par défaut.
--
--    langue : code de langue de la correction (ex. 'sw', 'wo'). NULL = "toutes langues" (c'est le
--             cas de TOUTES les leçons existantes : ce sont des faits généraux). Valeur par défaut
--             explicite NULL : on ne devine pas une langue pour les anciennes lignes.
--    type   : nature de la correction. Défaut 'fait' (fait général, comme les leçons actuelles) ;
--             'vocabulaire' (mot/expression dans une langue) ou 'traduction'.
--
--    ADD COLUMN IF NOT EXISTS : rejouer ce fichier deux fois ne fait rien la deuxième fois.
alter table public.luna_lessons
  add column if not exists langue text default null,
  add column if not exists type text default 'fait';

-- 2) Contrainte de valeurs autorisées pour `type` (NULL reste permis). Ajoutée seulement si elle
--    n'existe pas déjà. Les lignes existantes ont 'fait' (valeur par défaut) donc la respectent.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'luna_lessons_type_check' and conrelid = 'public.luna_lessons'::regclass
  ) then
    alter table public.luna_lessons
      add constraint luna_lessons_type_check
      check (type is null or type in ('fait', 'vocabulaire', 'traduction'));
  end if;
end
$$;

-- 3) Index pour filtrer les leçons validées par langue (lecture par luna-chat et par /admin).
create index if not exists luna_lessons_statut_langue_idx
  on public.luna_lessons (statut, langue);

-- 4) Lecture admin avec les nouvelles colonnes.
--    On N'ALTÈRE PAS admin_list_lessons() : changer ses colonnes de retour exigerait un DROP
--    FUNCTION, interdit ici, et casserait /admin tel qu'il fonctionne aujourd'hui. On AJOUTE
--    une fonction à côté ; Admin.jsx pourra l'adopter plus tard, à ton rythme.
--    Même contrôle d'accès que l'existante : réservée à l'admin (is_admin()).
create or replace function public.admin_list_lessons_v2()
returns table (
  id uuid,
  correction_text text,
  contexte text,
  statut text,
  langue text,
  type text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Accès refusé.';
  end if;
  return query
    select l.id, l.correction_text, l.contexte, l.statut, l.langue, l.type, l.created_at
    from public.luna_lessons l
    order by l.created_at desc;
end;
$$;
grant execute on function public.admin_list_lessons_v2() to authenticated;

-- admin_review_lesson(uuid, text) est inchangée : valider/rejeter fonctionne comme avant.
-- La règle fondamentale ne change pas non plus : une leçon n'est utilisée par LUNA que si
-- statut = 'validee', c'est-à-dire après validation humaine dans /admin.

notify pgrst, 'reload schema';

-- ============================================================================================
-- Vérification après application (à lancer dans l'éditeur SQL de Supabase) :
--   select count(*) from public.luna_lessons;                 -- même nombre qu'avant
--   select statut, count(*) from public.luna_lessons group by statut;   -- mêmes totaux qu'avant
--   select langue, type, count(*) from public.luna_lessons group by 1, 2;
--       -- attendu : une seule ligne  (null, 'fait', <nombre total de leçons>)
--
-- Le retour en arrière (qui retire seulement les deux colonnes ajoutées) est décrit dans
-- docs/exporter-donnees-supabase.md, volontairement hors de ce fichier : celui-ci ne contient
-- aucune instruction de suppression.
-- ============================================================================================
