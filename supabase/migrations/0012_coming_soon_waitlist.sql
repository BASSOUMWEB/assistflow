-- Réutilise vision_waitlist pour capter l'intérêt sur n'importe quelle fonctionnalité "BIENTÔT"
-- du dashboard (Gmail, Instagram, Facebook, X...), pas seulement LUNA VISION. La colonne
-- "feature" identifie laquelle ; null = inscription LUNA VISION d'origine.

alter table public.vision_waitlist add column if not exists feature text;

-- Le prénom n'a pas de sens pour une simple inscription "Me prévenir" par email — on ne le
-- redemande plus pour ce cas d'usage, sans casser l'ancien formulaire LUNA VISION qui continue
-- de l'envoyer.
alter table public.vision_waitlist alter column first_name drop not null;
