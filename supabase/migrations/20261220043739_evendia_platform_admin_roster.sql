-- Audited platform administrator roster management.
-- Every read/write function requires the existing platform-admin grant and AAL2.

create table if not exists public.platform_admin_audit (
  id uuid primary key default gen_random_uuid(),
  action text not null check (action in ('bootstrap_granted','granted','revoked')),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_label text not null,
  target_user_id uuid not null references auth.users(id) on delete restrict,
  target_email text not null,
  reason text not null,
  created_at timestamptz not null default now()
);
create index if not exists platform_admin_audit_created_idx
  on public.platform_admin_audit(created_at desc,id desc);
create index if not exists platform_admin_audit_target_idx
  on public.platform_admin_audit(target_user_id,created_at desc);

alter table public.platform_admin_audit enable row level security;
revoke all on public.platform_admin_audit from public,anon,authenticated;

create or replace function private.list_platform_admins()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_admins jsonb;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',pa.user_id,
    'email',u.email,
    'email_confirmed_at',u.email_confirmed_at,
    'granted_by',pa.granted_by,
    'granted_by_email',grantor.email,
    'created_at',pa.created_at
  ) order by pa.created_at asc),'[]'::jsonb)
  into v_admins
  from public.platform_admins pa
  join auth.users u on u.id=pa.user_id
  left join auth.users grantor on grantor.id=pa.granted_by;
  return jsonb_build_object('admins',v_admins);
end;
$$;
revoke all on function private.list_platform_admins() from public,anon,authenticated;
grant execute on function private.list_platform_admins() to authenticated;

create or replace function private.list_platform_admin_audit(p_limit integer default 25)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_entries jsonb;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]'::jsonb)
  into v_entries
  from (
    select a.id,a.action,a.actor_label,a.target_email,a.reason,a.created_at
    from public.platform_admin_audit a
    order by a.created_at desc,a.id desc
    limit greatest(1,least(coalesce(p_limit,25),100))
  ) q;
  return jsonb_build_object('entries',v_entries);
end;
$$;
revoke all on function private.list_platform_admin_audit(integer) from public,anon,authenticated;
grant execute on function private.list_platform_admin_audit(integer) to authenticated;

create or replace function private.grant_platform_admin(p_email text,p_reason text)
returns jsonb language plpgsql security definer set search_path=''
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

create or replace function private.revoke_platform_admin(p_target_user_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_email text;
  v_target_email text;
  v_reason text := btrim(coalesce(p_reason,''));
begin
  if v_actor is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  if p_target_user_id is null then
    raise exception 'Choose a platform administrator account' using errcode='22004';
  end if;
  if p_target_user_id=v_actor then
    raise exception 'You cannot revoke your own platform administrator access' using errcode='42501';
  end if;
  if length(v_reason)<5 or length(v_reason)>500 then
    raise exception 'A reason of 5 to 500 characters is required' using errcode='22023';
  end if;

  lock table public.platform_admins in exclusive mode;
  if (select count(*) from public.platform_admins)<=1 then
    raise exception 'The last platform administrator cannot be removed' using errcode='23514';
  end if;

  select u.email into v_target_email
  from public.platform_admins pa join auth.users u on u.id=pa.user_id
  where pa.user_id=p_target_user_id;
  if not found then
    raise exception 'Platform administrator account not found' using errcode='P0002';
  end if;
  select u.email into v_actor_email from auth.users u where u.id=v_actor;
  delete from public.platform_admins where user_id=p_target_user_id;
  insert into public.platform_admin_audit(
    action,actor_user_id,actor_label,target_user_id,target_email,reason
  ) values('revoked',v_actor,coalesce(v_actor_email,'Platform administrator'),p_target_user_id,v_target_email,v_reason);
  return true;
end;
$$;
revoke all on function private.revoke_platform_admin(uuid,text) from public,anon,authenticated;
grant execute on function private.revoke_platform_admin(uuid,text) to authenticated;

create or replace function public.list_platform_admins()
returns jsonb language sql security invoker set search_path=''
as $$ select private.list_platform_admins(); $$;
revoke all on function public.list_platform_admins() from public,anon,authenticated;
grant execute on function public.list_platform_admins() to authenticated;

create or replace function public.list_platform_admin_audit(p_limit integer default 25)
returns jsonb language sql security invoker set search_path=''
as $$ select private.list_platform_admin_audit(p_limit); $$;
revoke all on function public.list_platform_admin_audit(integer) from public,anon,authenticated;
grant execute on function public.list_platform_admin_audit(integer) to authenticated;

create or replace function public.grant_platform_admin(p_email text,p_reason text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.grant_platform_admin(p_email,p_reason); $$;
revoke all on function public.grant_platform_admin(text,text) from public,anon,authenticated;
grant execute on function public.grant_platform_admin(text,text) to authenticated;

create or replace function public.revoke_platform_admin(p_target_user_id uuid,p_reason text)
returns boolean language sql security invoker set search_path=''
as $$ select private.revoke_platform_admin(p_target_user_id,p_reason); $$;
revoke all on function public.revoke_platform_admin(uuid,text) from public,anon,authenticated;
grant execute on function public.revoke_platform_admin(uuid,text) to authenticated;
