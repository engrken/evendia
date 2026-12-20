-- Recovered source for the already-applied production migration:
-- 20261220034548_evendia_workspace_team_access
-- Reconstructed from deployed table metadata, pg_get_functiondef, RLS, and grants.
-- This file restores repository migration-source parity. Do not replay against production.

create schema if not exists private_workspace_api;
revoke all on schema private_workspace_api from public,anon,authenticated;
grant usage on schema private_workspace_api to authenticated;

create schema if not exists private_workspace_preview_api;
revoke all on schema private_workspace_preview_api from public;
grant usage on schema private_workspace_preview_api to anon,authenticated;

create table public.workspace_member_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invited_email text not null,
  invited_role text not null check (invited_role in ('planner','editor','viewer')),
  token_hash bytea not null unique check (octet_length(token_hash)=32),
  created_by uuid not null references auth.users(id) on delete restrict,
  accepted_by uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  constraint workspace_member_invites_invited_email_check
    check (
      invited_email=lower(btrim(invited_email))
      and char_length(invited_email) between 5 and 254
      and invited_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    )
);

create index workspace_member_invites_pending_email_uidx
  on public.workspace_member_invites(workspace_id,invited_email)
  where status='pending';
create index workspace_member_invites_workspace_status_created_idx
  on public.workspace_member_invites(workspace_id,status,created_at desc);
create index workspace_member_invites_created_by_idx
  on public.workspace_member_invites(created_by);
create index workspace_member_invites_accepted_by_idx
  on public.workspace_member_invites(accepted_by);

create table public.workspace_member_audit (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  invite_id uuid references public.workspace_member_invites(id) on delete set null,
  action text not null check (action in ('invite_created','invite_revoked','invite_accepted','role_updated','member_removed')),
  from_role text,
  to_role text,
  created_at timestamptz not null default now()
);

create index workspace_member_audit_workspace_created_idx
  on public.workspace_member_audit(workspace_id,created_at desc);
create index workspace_member_audit_actor_idx
  on public.workspace_member_audit(actor_user_id);
create index workspace_member_audit_target_idx
  on public.workspace_member_audit(target_user_id);
create index workspace_member_audit_invite_idx
  on public.workspace_member_audit(invite_id);

alter table public.workspace_member_invites enable row level security;
alter table public.workspace_member_audit enable row level security;
revoke all on public.workspace_member_invites from public,anon,authenticated;
revoke all on public.workspace_member_audit from public,anon,authenticated;
grant all on public.workspace_member_invites to service_role;
grant all on public.workspace_member_audit to service_role;

create or replace function private_workspace_api.can_manage_workspace(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path=''
as $function$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id=p_workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin')
  );
$function$;

revoke all on function private_workspace_api.can_manage_workspace(uuid)
  from public,anon,authenticated;

create or replace function private_workspace_api.create_workspace_member_invite(
  p_workspace_id uuid,p_email text,p_role text
)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_actor_id uuid:=auth.uid();
  v_email text:=lower(btrim(coalesce(p_email,'')));
  v_token text;
  v_invite_id uuid;
  v_expires_at timestamptz;
  v_existing_user uuid;
begin
  if v_actor_id is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if p_workspace_id is null
    or char_length(v_email) not between 5 and 254
    or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  then
    raise exception 'Enter a valid workspace member email address' using errcode='22023';
  end if;
  if p_role is null or p_role not in ('planner','editor','viewer') then
    raise exception 'Invitations can only assign planner, editor, or viewer roles' using errcode='22023';
  end if;

  perform 1 from public.workspaces w where w.id=p_workspace_id for update;
  if not found or not private_workspace_api.can_manage_workspace(p_workspace_id) then
    raise exception 'Only the workspace owner or admin can invite members' using errcode='42501';
  end if;

  select u.id into v_existing_user
  from auth.users u
  join public.workspace_members wm on wm.user_id=u.id and wm.workspace_id=p_workspace_id
  where lower(u.email)=v_email
  limit 1;
  if v_existing_user is not null then
    raise exception 'This account is already a member of the workspace' using errcode='23505';
  end if;

  update public.workspace_member_invites
  set status='revoked',revoked_at=now()
  where workspace_id=p_workspace_id and invited_email=v_email and status='pending';

  v_token:=rtrim(translate(encode(extensions.gen_random_bytes(32),'base64'),'+/','-_'),'=');
  v_expires_at:=now()+interval '30 days';

  insert into public.workspace_member_invites(
    workspace_id,invited_email,invited_role,token_hash,created_by,expires_at
  ) values (
    p_workspace_id,v_email,p_role,
    extensions.digest(convert_to(v_token,'UTF8'),'sha256'),
    v_actor_id,v_expires_at
  ) returning id into v_invite_id;

  insert into public.workspace_member_audit(
    workspace_id,actor_user_id,target_user_id,invite_id,action,to_role
  ) values (
    p_workspace_id,v_actor_id,
    (select u.id from auth.users u where lower(u.email)=v_email limit 1),
    v_invite_id,'invite_created',p_role
  );

  return jsonb_build_object(
    'invite_id',v_invite_id,'email',v_email,'role',p_role,
    'token',v_token,'expires_at',v_expires_at
  );
end;
$function$;

create or replace function private_workspace_api.accept_workspace_member_invite(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_user_email text;
  v_confirmed_at timestamptz;
  v_invite public.workspace_member_invites%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sign in before accepting this workspace invitation' using errcode='28000';
  end if;
  if p_token is null or char_length(p_token)<>43 or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'This workspace invitation is invalid, expired, or revoked' using errcode='22023';
  end if;

  select lower(u.email),u.email_confirmed_at
  into v_user_email,v_confirmed_at
  from auth.users u where u.id=v_user_id;
  if v_user_email is null or v_confirmed_at is null then
    raise exception 'Verify your email address before accepting this workspace invitation' using errcode='42501';
  end if;

  select * into v_invite
  from public.workspace_member_invites i
  where i.token_hash=extensions.digest(convert_to(p_token,'UTF8'),'sha256')
  for update;
  if not found or v_invite.status<>'pending' or v_invite.expires_at<=now() then
    raise exception 'This workspace invitation is invalid, expired, or revoked' using errcode='22023';
  end if;
  if v_invite.invited_email<>v_user_email then
    raise exception 'Sign in with the verified email address invited to this workspace' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=v_invite.workspace_id and wm.user_id=v_user_id
  ) then
    if not exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id=v_invite.workspace_id and wm.role in ('owner','admin')
    ) then
      raise exception 'This workspace no longer has an active owner or admin' using errcode='42501';
    end if;
    insert into public.workspace_members(workspace_id,user_id,role)
    values(v_invite.workspace_id,v_user_id,v_invite.invited_role);
  else
    raise exception 'This account is already a member of the workspace' using errcode='23505';
  end if;

  update public.workspace_member_invites
  set status='accepted',accepted_by=v_user_id,accepted_at=now()
  where id=v_invite.id and status='pending';

  insert into public.workspace_member_audit(
    workspace_id,actor_user_id,target_user_id,invite_id,action,to_role
  ) values (
    v_invite.workspace_id,v_user_id,v_user_id,v_invite.id,'invite_accepted',v_invite.invited_role
  );

  return jsonb_build_object('workspace_id',v_invite.workspace_id,'role',v_invite.invited_role);
end;
$function$;

create or replace function private_workspace_api.list_workspace_access(p_workspace_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_members jsonb;
  v_invites jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_workspace_id is null or not private_workspace_api.can_manage_workspace(p_workspace_id) then
    raise exception 'Only workspace owners and admins can view the team roster' using errcode='42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',wm.user_id,'email',u.email,'display_name',p.display_name,
    'role',wm.role,'joined_at',wm.created_at
  ) order by wm.created_at asc),'[]'::jsonb)
  into v_members
  from public.workspace_members wm
  left join auth.users u on u.id=wm.user_id
  left join public.profiles p on p.user_id=wm.user_id
  where wm.workspace_id=p_workspace_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',i.id,'email',i.invited_email,'role',i.invited_role,
    'created_at',i.created_at,'expires_at',i.expires_at
  ) order by i.created_at desc),'[]'::jsonb)
  into v_invites
  from public.workspace_member_invites i
  where i.workspace_id=p_workspace_id and i.status='pending' and i.expires_at>now();

  return jsonb_build_object('members',v_members,'invites',v_invites);
end;
$function$;

create or replace function private_workspace_api.remove_workspace_member(
  p_workspace_id uuid,p_member_user_id uuid
)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_role text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_workspace_id is null or p_member_user_id is null then
    raise exception 'Choose a valid workspace member' using errcode='22023';
  end if;
  if not private_workspace_api.can_manage_workspace(p_workspace_id) then
    raise exception 'Only the workspace owner or admin can remove workspace members' using errcode='42501';
  end if;

  select wm.role into v_role
  from public.workspace_members wm
  where wm.workspace_id=p_workspace_id and wm.user_id=p_member_user_id
  for update;
  if not found then raise exception 'Workspace member not found' using errcode='P0002'; end if;
  if v_role in ('owner','admin') then
    raise exception 'Owner and admin memberships are protected from removal here' using errcode='42501';
  end if;

  delete from public.workspace_members
  where workspace_id=p_workspace_id and user_id=p_member_user_id;

  insert into public.workspace_member_audit(
    workspace_id,actor_user_id,target_user_id,action,from_role
  ) values (p_workspace_id,auth.uid(),p_member_user_id,'member_removed',v_role);

  return true;
end;
$function$;

create or replace function private_workspace_api.revoke_workspace_member_invite(p_invite_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare
  v_workspace_id uuid;
  v_email text;
  v_role text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select i.workspace_id,i.invited_email,i.invited_role
  into v_workspace_id,v_email,v_role
  from public.workspace_member_invites i
  where i.id=p_invite_id and i.status='pending'
  for update;
  if not found or not private_workspace_api.can_manage_workspace(v_workspace_id) then
    raise exception 'The pending workspace invitation could not be found' using errcode='42501';
  end if;

  update public.workspace_member_invites
  set status='revoked',revoked_at=now()
  where id=p_invite_id and status='pending';

  insert into public.workspace_member_audit(
    workspace_id,actor_user_id,invite_id,action,from_role
  ) values (v_workspace_id,auth.uid(),p_invite_id,'invite_revoked',v_role);

  return true;
end;
$function$;

create or replace function private_workspace_api.update_workspace_member_role(
  p_workspace_id uuid,p_member_user_id uuid,p_role text
)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_from_role text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_workspace_id is null or p_member_user_id is null
    or p_role is null or p_role not in ('planner','editor','viewer')
  then
    raise exception 'Choose a valid member and a non-privileged workspace role' using errcode='22023';
  end if;
  if not private_workspace_api.can_manage_workspace(p_workspace_id) then
    raise exception 'Only the workspace owner or admin can change member roles' using errcode='42501';
  end if;

  select wm.role into v_from_role
  from public.workspace_members wm
  where wm.workspace_id=p_workspace_id and wm.user_id=p_member_user_id
  for update;
  if not found then raise exception 'Workspace member not found' using errcode='P0002'; end if;
  if v_from_role in ('owner','admin') then
    raise exception 'Owner and admin roles cannot be changed through this member screen' using errcode='42501';
  end if;

  update public.workspace_members set role=p_role
  where workspace_id=p_workspace_id and user_id=p_member_user_id;

  insert into public.workspace_member_audit(
    workspace_id,actor_user_id,target_user_id,action,from_role,to_role
  ) values (p_workspace_id,auth.uid(),p_member_user_id,'role_updated',v_from_role,p_role);

  return true;
end;
$function$;

create or replace function private_workspace_preview_api.preview_workspace_member_invite(p_token text)
returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare v_preview jsonb;
begin
  if p_token is null or char_length(p_token)<>43 or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;

  select jsonb_build_object(
    'workspace_name',w.name,
    'invited_role',i.invited_role,
    'expires_at',i.expires_at
  )
  into v_preview
  from public.workspace_member_invites i
  join public.workspaces w on w.id=i.workspace_id
  where i.token_hash=extensions.digest(convert_to(p_token,'UTF8'),'sha256')
    and i.status='pending'
    and i.expires_at>now()
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id=i.workspace_id and wm.role in ('owner','admin')
    );

  return v_preview;
end;
$function$;

revoke all on function private_workspace_preview_api.preview_workspace_member_invite(text)
  from public,authenticated;
grant execute on function private_workspace_preview_api.preview_workspace_member_invite(text)
  to anon,authenticated;

revoke all on function private_workspace_api.accept_workspace_member_invite(text)
  from public,anon,authenticated;
revoke all on function private_workspace_api.create_workspace_member_invite(uuid,text,text)
  from public,anon,authenticated;
revoke all on function private_workspace_api.list_workspace_access(uuid)
  from public,anon,authenticated;
revoke all on function private_workspace_api.remove_workspace_member(uuid,uuid)
  from public,anon,authenticated;
revoke all on function private_workspace_api.revoke_workspace_member_invite(uuid)
  from public,anon,authenticated;
revoke all on function private_workspace_api.update_workspace_member_role(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function private_workspace_api.accept_workspace_member_invite(text) to authenticated;
grant execute on function private_workspace_api.create_workspace_member_invite(uuid,text,text) to authenticated;
grant execute on function private_workspace_api.list_workspace_access(uuid) to authenticated;
grant execute on function private_workspace_api.remove_workspace_member(uuid,uuid) to authenticated;
grant execute on function private_workspace_api.revoke_workspace_member_invite(uuid) to authenticated;
grant execute on function private_workspace_api.update_workspace_member_role(uuid,uuid,text) to authenticated;

create or replace function public.create_workspace_member_invite(
  p_workspace_id uuid,p_email text,p_role text
)
returns jsonb language sql security invoker set search_path=''
as $function$ select private_workspace_api.create_workspace_member_invite(p_workspace_id,p_email,p_role); $function$;

create or replace function public.accept_workspace_member_invite(p_token text)
returns jsonb language sql security invoker set search_path=''
as $function$ select private_workspace_api.accept_workspace_member_invite(p_token); $function$;

create or replace function public.list_workspace_access(p_workspace_id uuid)
returns jsonb language sql security invoker set search_path=''
as $function$ select private_workspace_api.list_workspace_access(p_workspace_id); $function$;

create or replace function public.remove_workspace_member(p_workspace_id uuid,p_member_user_id uuid)
returns boolean language sql security invoker set search_path=''
as $function$ select private_workspace_api.remove_workspace_member(p_workspace_id,p_member_user_id); $function$;

create or replace function public.revoke_workspace_member_invite(p_invite_id uuid)
returns boolean language sql security invoker set search_path=''
as $function$ select private_workspace_api.revoke_workspace_member_invite(p_invite_id); $function$;

create or replace function public.update_workspace_member_role(
  p_workspace_id uuid,p_member_user_id uuid,p_role text
)
returns boolean language sql security invoker set search_path=''
as $function$ select private_workspace_api.update_workspace_member_role(p_workspace_id,p_member_user_id,p_role); $function$;

create or replace function public.preview_workspace_member_invite(p_token text)
returns jsonb language sql security invoker set search_path=''
as $function$ select private_workspace_preview_api.preview_workspace_member_invite(p_token); $function$;

revoke all on function public.create_workspace_member_invite(uuid,text,text) from public,anon,authenticated;
revoke all on function public.accept_workspace_member_invite(text) from public,anon,authenticated;
revoke all on function public.list_workspace_access(uuid) from public,anon,authenticated;
revoke all on function public.remove_workspace_member(uuid,uuid) from public,anon,authenticated;
revoke all on function public.revoke_workspace_member_invite(uuid) from public,anon,authenticated;
revoke all on function public.update_workspace_member_role(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.preview_workspace_member_invite(text) from public,anon,authenticated;

grant execute on function public.create_workspace_member_invite(uuid,text,text) to authenticated;
grant execute on function public.accept_workspace_member_invite(text) to authenticated;
grant execute on function public.list_workspace_access(uuid) to authenticated;
grant execute on function public.remove_workspace_member(uuid,uuid) to authenticated;
grant execute on function public.revoke_workspace_member_invite(uuid) to authenticated;
grant execute on function public.update_workspace_member_role(uuid,uuid,text) to authenticated;
grant execute on function public.preview_workspace_member_invite(text) to anon,authenticated;
