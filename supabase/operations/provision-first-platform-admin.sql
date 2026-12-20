-- ONE-TIME FIRST PLATFORM ADMINISTRATOR BOOTSTRAP.
-- Execute manually in the trusted Supabase SQL Editor as the postgres role.
-- Create the intended Auth user through a trusted process first, confirm their
-- email, and replace BOTH placeholders below. Do not commit real identifiers.
-- This script intentionally refuses to run if any platform admin already exists.

do $bootstrap$
declare
  v_user_id uuid := '00000000-0000-0000-0000-000000000000';
  v_expected_email text := lower(btrim('REPLACE_WITH_EXACT_CONFIRMED_EMAIL'));
  v_actual_email text;
begin
  if current_user <> 'postgres' then
    raise exception 'Run this one-time bootstrap as the trusted postgres database role';
  end if;
  if exists(select 1 from public.platform_admins) then
    raise exception 'A platform administrator already exists; use the AAL2-gated administrator console instead';
  end if;
  if exists(select 1 from public.platform_admin_audit where action='bootstrap_granted') then
    raise exception 'A first-admin bootstrap has already been recorded; contact the platform owner';
  end if;
  select lower(u.email) into v_actual_email
  from auth.users u
  where u.id=v_user_id and u.email_confirmed_at is not null;
  if not found then
    raise exception 'The specified Auth user does not exist or does not have a confirmed email';
  end if;
  if v_expected_email='replace_with_exact_confirmed_email' or v_actual_email<>v_expected_email then
    raise exception 'The exact confirmed email does not match the specified Auth user UUID';
  end if;

  insert into public.platform_admins(user_id,granted_by)
  values(v_user_id,null);

  insert into public.platform_admin_audit(
    action,actor_user_id,actor_label,target_user_id,target_email,reason
  ) values(
    'bootstrap_granted',null,'Trusted database operator (manual first-admin bootstrap)',
    v_user_id,v_actual_email,
    'Initial platform administrator provisioned through the trusted database bootstrap. The account must complete TOTP authenticator verification before using the platform console.'
  );
end;
$bootstrap$;
