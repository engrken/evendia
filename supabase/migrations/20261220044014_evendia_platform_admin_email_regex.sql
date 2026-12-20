-- Fix SQL email validation for administrator grants.
-- Use POSIX character classes to avoid backslash-escaping differences.
create or replace function private.grant_platform_admin(p_email text,p_reason text)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_email text;
  v_target_id uuid;
  v_target_email text;
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_reason text := btrim(coalesce(p_reason,''));
begin
  if v_actor is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  if length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Enter a valid account email address' using errcode='22023';
  end if;
  if length(v_reason)<5 or length(v_reason)>500 then
    raise exception 'A reason of 5 to 500 characters is required' using errcode='22023';
  end if;

  select u.id,u.email into v_target_id,v_target_email
  from auth.users u
  where lower(u.email)=v_email and u.email_confirmed_at is not null
  limit 1;
  if not found then
    raise exception 'No existing account with that confirmed email address was found' using errcode='P0002';
  end if;
  if exists(select 1 from public.platform_admins pa where pa.user_id=v_target_id) then
    raise exception 'This account is already a platform administrator' using errcode='23505';
  end if;

  select u.email into v_actor_email from auth.users u where u.id=v_actor;
  insert into public.platform_admins(user_id,granted_by) values(v_target_id,v_actor);
  insert into public.platform_admin_audit(
    action,actor_user_id,actor_label,target_user_id,target_email,reason
  ) values('granted',v_actor,coalesce(v_actor_email,'Platform administrator'),v_target_id,v_target_email,v_reason);
  return jsonb_build_object('user_id',v_target_id,'email',v_target_email);
end;
$$;
revoke all on function private.grant_platform_admin(text,text) from public,anon,authenticated;
grant execute on function private.grant_platform_admin(text,text) to authenticated;
