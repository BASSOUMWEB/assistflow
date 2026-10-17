-- Rend l'outil Rendez-vous utilisable par des professionnels (ex: réservations restaurant), pas
-- seulement des rendez-vous personnels : nom/téléphone du client (peut différer du compte
-- connecté), taille du groupe, statut, notes. Tous les nouveaux champs sont optionnels — un
-- rendez-vous personnel simple reste juste "titre + date".
alter table public.appointments add column if not exists customer_name text;
alter table public.appointments add column if not exists customer_phone text;
alter table public.appointments add column if not exists party_size integer;
alter table public.appointments add column if not exists notes text;
alter table public.appointments add column if not exists status text not null default 'confirme'
  check (status in ('confirme', 'en_attente', 'annule'));

NOTIFY pgrst, 'reload schema';
