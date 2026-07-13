-- Cause probable de "l'historique n'affiche rien" : luna_chats (migration 0015) a été introduite
-- APRÈS luna_conversations — les messages échangés avant cette date ont chat_id = null et
-- n'appartiennent donc à AUCUNE ligne de luna_chats, donc invisibles dans le menu latéral même
-- si luna_conversations contient bel et bien des messages pour cet utilisateur. Ce n'est pas un
-- bug de requête côté frontend : la liste qu'il affiche est réellement vide pour ces messages-là.
--
-- Correctif additif, sans perte de données : pour chaque utilisateur ayant des messages
-- orphelins (chat_id null), crée UNE ligne luna_chats "Ancien historique" et y rattache tous ses
-- messages orphelins. Les conversations créées après le 15/07 (migration luna_chats) ne sont pas
-- concernées, elles ont déjà un chat_id correct.

do $$
declare
  r record;
  new_chat_id uuid;
begin
  for r in
    select distinct user_id
    from public.luna_conversations
    where chat_id is null
  loop
    insert into public.luna_chats (user_id, title)
    values (r.user_id, 'Ancien historique')
    returning id into new_chat_id;

    update public.luna_conversations
    set chat_id = new_chat_id
    where user_id = r.user_id
      and chat_id is null;
  end loop;
end $$;

NOTIFY pgrst, 'reload schema';
