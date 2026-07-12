-- Anti brute-force : blocage automatique après 3 échecs de connexion sur 15 minutes.
-- Le comptage se fait côté base (SECURITY DEFINER) pour ne pas dépendre d'un état
-- côté client falsifiable. Le client (anon) ne peut ni lire ni écrire directement
-- dans login_attempts / security_events : il passe uniquement par ces deux fonctions RPC.

create or replace function public.check_login_lockout(p_email text)
returns table (locked boolean, retry_at timestamptz, recent_failures integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz := now() - interval '15 minutes';
  v_failures integer;
  v_oldest timestamptz;
begin
  select count(*), min(created_at)
    into v_failures, v_oldest
  from public.login_attempts
  where email = lower(p_email)
    and success = false
    and created_at >= v_window;

  if v_failures >= 3 then
    return query select true, v_oldest + interval '15 minutes', v_failures;
  else
    return query select false, null::timestamptz, coalesce(v_failures, 0);
  end if;
end;
$$;

revoke all on function public.check_login_lockout(text) from public;
grant execute on function public.check_login_lockout(text) to anon, authenticated;

create or replace function public.record_login_attempt(p_email text, p_success boolean)
returns table (locked boolean, retry_at timestamptz, recent_failures integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_failures integer;
  v_oldest timestamptz;
begin
  insert into public.login_attempts (email, success) values (lower(p_email), p_success);

  if p_success then
    return query select false, null::timestamptz, 0;
    return;
  end if;

  select count(*), min(created_at)
    into v_failures, v_oldest
  from public.login_attempts
  where email = lower(p_email)
    and success = false
    and created_at >= now() - interval '15 minutes';

  if v_failures >= 3 then
    insert into public.security_events (type, severity, email, message)
    values (
      'lockout', 'high', lower(p_email),
      format('Compte %s bloqué 15 minutes après %s tentatives de connexion échouées.', lower(p_email), v_failures)
    );
    return query select true, v_oldest + interval '15 minutes', v_failures;
  else
    insert into public.security_events (type, severity, email, message)
    values (
      'login_attempt', 'warning', lower(p_email),
      format('Tentative de connexion échouée pour %s (%s/3 avant blocage).', lower(p_email), v_failures)
    );
    return query select false, null::timestamptz, v_failures;
  end if;
end;
$$;

revoke all on function public.record_login_attempt(text, boolean) from public;
grant execute on function public.record_login_attempt(text, boolean) to anon, authenticated;
