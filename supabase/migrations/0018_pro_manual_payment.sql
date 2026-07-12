-- Active l'encaissement manuel de l'abonnement PRO : limite FREE resserrée à 10 messages/jour
-- (au lieu de 20) et confirmée vérifiée côté Edge Function via check_and_increment_usage
-- (déjà en place depuis 0009_usage_limits.sql). La colonne plan (free/starter/pro/business)
-- existe déjà sur profiles — c'est elle qui sert de source de vérité : passer une ligne à
-- 'pro' débloque des conversations illimitées (limit_for renvoie NULL pour tout plan non listé
-- explicitement ci-dessous, donc 'pro' et 'business' sont déjà illimités sans rien ajouter).

create or replace function public.limit_for(p_plan text, p_kind text)
returns integer
language sql
immutable
as $$
  select case p_kind
    when 'messages' then case p_plan when 'free' then 10 when 'starter' then 100 else null end
    when 'searches' then case p_plan when 'free' then 5 when 'starter' then 20 else null end
    when 'tasks' then case p_plan when 'free' then 3 else null end
  end;
$$;
