-- Table temporaire, sans RLS, uniquement pour vérifier en direct (via la clé anon, sans navigateur
-- disponible dans ce sandbox) que le backfill de la migration 0021 a bien fonctionné. Supprimée
-- juste après lecture par la migration 0023.
create table public._debug_verify_0021 as
select
  (select count(*) from public.luna_conversations where chat_id is null) as orphans_remaining,
  (select count(*) from public.luna_chats where title = 'Ancien historique') as ancien_historique_chats,
  (select count(*) from public.luna_chats) as total_chats,
  (select count(*) from public.luna_conversations) as total_messages;

NOTIFY pgrst, 'reload schema';
