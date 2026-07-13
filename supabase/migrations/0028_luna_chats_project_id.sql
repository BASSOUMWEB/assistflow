-- Rattache chaque conversation (luna_chats, l'entité "fil de discussion") à un projet, pour que
-- l'ouverture d'un projet puisse lister les conversations qui lui sont liées — jusqu'ici,
-- project_id n'existait que sur luna_conversations (les messages individuels), pas sur
-- luna_chats, donc aucune vue "conversations de ce projet" n'était possible.
alter table public.luna_chats add column if not exists project_id uuid
  references public.luna_projects (id) on delete set null;
create index if not exists luna_chats_project_idx on public.luna_chats (project_id);

NOTIFY pgrst, 'reload schema';
