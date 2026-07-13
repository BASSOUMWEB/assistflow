-- Extension de user_settings pour la page Paramètres : thème, couleur d'accentuation,
-- notifications, et tranche d'âge (protection des mineurs — lue par luna-chat pour adapter
-- le ton et refuser poliment ce qui n'est pas adapté à un enfant/ado).
-- Le plan (Starter/Pro/Business) reste sur profiles.plan (0009_usage_limits.sql) : pas de
-- colonne dupliquée ici, "Restaurer mes achats" relit directement profiles.plan.

alter table public.user_settings add column if not exists theme text not null default 'dark'
  check (theme in ('dark', 'light'));
alter table public.user_settings add column if not exists accent_color text not null default 'purple'
  check (accent_color in ('purple', 'blue', 'pink', 'emerald', 'gold'));
alter table public.user_settings add column if not exists notif_emails boolean not null default true;
alter table public.user_settings add column if not exists notif_bassil_alerts boolean not null default true;
alter table public.user_settings add column if not exists age_range text
  check (age_range in ('under13', '13-17', '18plus'));

NOTIFY pgrst, 'reload schema';
