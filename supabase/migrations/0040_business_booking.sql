-- Réservations en ligne pour les comptes "business" : une page publique par commerçant
-- (assistflow-ai.com/r/<slug>), sans compte requis côté client, où LUNA (en mode réservation
-- restreint, pas la LUNA complète avec mémoire) récolte les infos et crée le rendez-vous
-- directement chez le commerçant. Accès en lecture au slug/nom via service_role uniquement
-- (RLS de profiles reste inchangée : personne ne peut lire le profil d'un autre utilisateur
-- directement) — c'est l'Edge Function public-booking-chat qui fait ce pont, jamais le client.
alter table public.profiles add column if not exists booking_slug text unique;
alter table public.profiles add column if not exists business_name text;
alter table public.profiles add column if not exists booking_enabled boolean not null default false;

NOTIFY pgrst, 'reload schema';
