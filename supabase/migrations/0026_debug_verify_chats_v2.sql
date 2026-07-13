-- Revérification rapide (table temporaire, supprimée juste après lecture) : l'historique des
-- conversations a-t-il régressé depuis le backfill de la migration 0021 ?
create table public._debug_verify_0026 as
select
  (select count(*) from public.luna_conversations where chat_id is null) as orphans_remaining,
  (select count(*) from public.luna_chats) as total_chats,
  (select count(*) from public.luna_conversations) as total_messages;
alter table public._debug_verify_0026 disable row level security;
grant select on public._debug_verify_0026 to anon;

NOTIFY pgrst, 'reload schema';
