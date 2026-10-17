-- Brouillons de réponse aux commentaires TikTok, rédigés par LUNA. L'API publique TikTok
-- (scope user.info.basic,video.list utilisé par tiktok_connections) ne permet pas de publier une
-- réponse automatiquement — seule l'API Business/Content Posting de TikTok le permettrait, et
-- nécessite une approbation séparée non obtenue à ce jour. En attendant : LUNA rédige,
-- l'utilisateur copie/colle sur TikTok en un clic.
alter table public.tiktok_comments add column if not exists reply_draft text;
alter table public.tiktok_comments add column if not exists reply_drafted_at timestamptz;

-- La policy 0035 n'autorisait que la lecture (écrite uniquement par l'Edge Function via
-- service_role) — il faut désormais aussi l'update scopé au propriétaire, pour que
-- tiktok-suggest-reply (appelée avec le JWT de l'utilisateur, pas service_role) puisse
-- enregistrer le brouillon de réponse sur SON PROPRE commentaire.
drop policy if exists "Users can update own tiktok comments" on public.tiktok_comments;
create policy "Users can update own tiktok comments" on public.tiktok_comments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
