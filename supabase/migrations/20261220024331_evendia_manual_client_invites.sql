-- Manual-share client invitations and organizer event-access management.
-- Invite tokens are 256-bit bearer values; only their SHA-256 digests are stored.
-- No Auth users are created and no email is sent by these functions.

alter table public.event_client_members add column if not exists client_email text;

create or replace function private.can_manage_event_client_access(p_event_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id = p_event_id and e.archived_at is null
      and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin')
  );
$$;
revoke all on function private.can_manage_event_client_access(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.can_manage_event_client_access(uuid) to authenticated;

drop policy if exists event_client_members_select_own on public.event_client_members;
create policy event_client_members_select_own_or_event_admin on public.event_client_members
for select to authenticated
using (user_id=(select auth.uid()) or (select private.can_manage_event_client_access(event_client_members.event_id)));

create table public.event_client_invites (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  invited_email text not null check (
    char_length(invited_email) between 5 and 254
    and invited_email=lower(trim(invited_email))
    and invited_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  token_hash bytea not null unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  accepted_by uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check(status in ('pending','accepted','revoked')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default(now()+interval '30 days'),
  accepted_at timestamptz,
  revoked_at timestamptz,
  constraint event_client_invites_state_check check (
    (status='pending' and accepted_by is null and accepted_at is null and revoked_at is null)
    or (status='accepted' and accepted_by is not null and accepted_at is not null and revoked_at is null)
    or (status='revoked' and revoked_at is not null)
  )
);
create index event_client_invites_event_created_idx on public.event_client_invites(event_id,created_at desc);
create index event_client_invites_pending_expiry_idx on public.event_client_invites(event_id,expires_at) where status='pending';
create unique index event_client_invites_one_pending_email_idx on public.event_client_invites(event_id,invited_email) where status='pending';
alter table public.event_client_invites enable row level security;
revoke all on public.event_client_invites from public,anon,authenticated;
create policy event_client_invites_deny_data_api_access on public.event_client_invites
for all to anon,authenticated using(false) with check(false);

create or replace function private.create_event_client_invite(p_event_id uuid,p_email text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
 v_actor_id uuid:=auth.uid(); v_email text:=lower(trim(coalesce(p_email,'')));
 v_token text; v_invite_id uuid; v_expires_at timestamptz;
begin
 if v_actor_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_event_id is null or char_length(v_email) not between 5 and 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
  raise exception 'Enter a valid email address for the client' using errcode='22023';
 end if;
 perform 1 from public.events where id=p_event_id and archived_at is null for update;
 if not found or not private.can_manage_event_client_access(p_event_id) then
  raise exception 'Only the event workspace owner or admin can invite a client' using errcode='42501';
 end if;
 update public.event_client_invites set status='revoked',revoked_at=now()
 where event_id=p_event_id and invited_email=v_email and status='pending';
 v_token:=rtrim(translate(encode(gen_random_bytes(32),'base64'),'+/','-_'),'=');
 v_expires_at:=now()+interval '30 days';
 insert into public.event_client_invites(event_id,invited_email,token_hash,created_by,expires_at)
 values(p_event_id,v_email,digest(convert_to(v_token,'UTF8'),'sha256'),v_actor_id,v_expires_at)
 returning id into v_invite_id;
 return jsonb_build_object('invite_id',v_invite_id,'email',v_email,'token',v_token,'expires_at',v_expires_at);
end;
$$;
revoke all on function private.create_event_client_invite(uuid,text) from public,anon;
grant execute on function private.create_event_client_invite(uuid,text) to authenticated;
create or replace function public.create_event_client_invite(p_event_id uuid,p_email text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.create_event_client_invite(p_event_id,p_email); $$;
revoke all on function public.create_event_client_invite(uuid,text) from public,anon,authenticated;
grant execute on function public.create_event_client_invite(uuid,text) to authenticated;

create or replace function private.list_event_client_access(p_event_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_members jsonb; v_invites jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if not private.can_manage_event_client_access(p_event_id) then
  raise exception 'You do not have permission to manage this event client access' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'email',client_email,'granted_at',granted_at) order by granted_at desc),'[]'::jsonb)
 into v_members from public.event_client_members where event_id=p_event_id and status='active';
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'email',invited_email,'created_at',created_at,'expires_at',expires_at) order by created_at desc),'[]'::jsonb)
 into v_invites from public.event_client_invites
 where event_id=p_event_id and status='pending' and expires_at>now();
 return jsonb_build_object('members',v_members,'invites',v_invites);
end;
$$;
revoke all on function private.list_event_client_access(uuid) from public,anon;
grant execute on function private.list_event_client_access(uuid) to authenticated;
create or replace function public.list_event_client_access(p_event_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.list_event_client_access(p_event_id); $$;
revoke all on function public.list_event_client_access(uuid) from public,anon,authenticated;
grant execute on function public.list_event_client_access(uuid) to authenticated;

create or replace function private.revoke_event_client_invite(p_invite_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare v_event_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
 select event_id into v_event_id from public.event_client_invites where id=p_invite_id and status='pending' for update;
 if not found or not private.can_manage_event_client_access(v_event_id) then
  raise exception 'The pending client invitation could not be found' using errcode='42501';
 end if;
 update public.event_client_invites set status='revoked',revoked_at=now() where id=p_invite_id and status='pending';
end;
$$;
revoke all on function private.revoke_event_client_invite(uuid) from public,anon;
grant execute on function private.revoke_event_client_invite(uuid) to authenticated;
create or replace function public.revoke_event_client_invite(p_invite_id uuid)
returns void language sql security invoker set search_path=''
as $$ select private.revoke_event_client_invite(p_invite_id); $$;
revoke all on function public.revoke_event_client_invite(uuid) from public,anon,authenticated;
grant execute on function public.revoke_event_client_invite(uuid) to authenticated;

create or replace function private.preview_event_client_invite(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_preview jsonb;
begin
 if p_token is null or char_length(p_token)<>43 then return null; end if;
 select jsonb_build_object('event_id',e.id,'event_title',e.title,'event_kind',e.kind,'event_date',e.event_date,'venue',e.venue,'expires_at',i.expires_at)
 into v_preview
 from public.event_client_invites i join public.events e on e.id=i.event_id
 where i.token_hash=digest(convert_to(p_token,'UTF8'),'sha256')
   and i.status='pending' and i.expires_at>now() and e.archived_at is null;
 return v_preview;
end;
$$;
revoke all on function private.preview_event_client_invite(text) from public,anon;
grant execute on function private.preview_event_client_invite(text) to anon,authenticated;
create or replace function public.preview_event_client_invite(p_token text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.preview_event_client_invite(p_token); $$;
revoke all on function public.preview_event_client_invite(text) from public,anon,authenticated;
grant execute on function public.preview_event_client_invite(text) to anon,authenticated;

create or replace function private.claim_event_client_invite(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_user_id uuid:=auth.uid(); v_user_email text; v_confirmed_at timestamptz;
 v_invite public.event_client_invites%rowtype; v_event public.events%rowtype;
begin
 if v_user_id is null then raise exception 'Sign in before accepting this client invitation' using errcode='28000'; end if;
 if p_token is null or char_length(p_token)<>43 then raise exception 'This invitation is invalid, expired, or has been revoked' using errcode='22023'; end if;
 select lower(u.email),u.email_confirmed_at into v_user_email,v_confirmed_at from auth.users u where u.id=v_user_id;
 if v_user_email is null or v_confirmed_at is null then
  raise exception 'Verify your email address before accepting this invitation' using errcode='42501';
 end if;
 select * into v_invite from public.event_client_invites i
 where i.token_hash=digest(convert_to(p_token,'UTF8'),'sha256') for update;
 if not found or v_invite.status<>'pending' or v_invite.expires_at<=now() then
  raise exception 'This invitation is invalid, expired, or has been revoked' using errcode='22023';
 end if;
 if v_invite.invited_email<>v_user_email then
  raise exception 'Sign in with the verified email address the organizer invited' using errcode='42501';
 end if;
 select * into v_event from public.events e where e.id=v_invite.event_id and e.archived_at is null;
 if not found then raise exception 'This event is no longer available for client access' using errcode='22023'; end if;
 insert into public.event_client_members(event_id,user_id,granted_by,revoked_by,status,granted_at,revoked_at,client_email)
 values(v_invite.event_id,v_user_id,v_invite.created_by,null,'active',now(),null,v_user_email)
 on conflict(event_id,user_id) do update set granted_by=excluded.granted_by,revoked_by=null,status='active',
   granted_at=now(),revoked_at=null,client_email=excluded.client_email;
 update public.event_client_invites set status='accepted',accepted_by=v_user_id,accepted_at=now() where id=v_invite.id;
 return jsonb_build_object('event_id',v_event.id,'event_title',v_event.title);
end;
$$;
revoke all on function private.claim_event_client_invite(text) from public,anon;
grant execute on function private.claim_event_client_invite(text) to authenticated;
create or replace function public.claim_event_client_invite(p_token text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.claim_event_client_invite(p_token); $$;
revoke all on function public.claim_event_client_invite(text) from public,anon,authenticated;
grant execute on function public.claim_event_client_invite(text) to authenticated;

create or replace function private.set_event_client_access(p_event_id uuid,p_client_user_id uuid,p_active boolean)
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor_id uuid:=auth.uid(); v_client_email text;
begin
 if v_actor_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_event_id is null or p_client_user_id is null or p_active is null then
  raise exception 'Event, client account, and access state are required' using errcode='22004';
 end if;
 if not private.can_manage_event_client_access(p_event_id) then
  raise exception 'Only the event workspace owner or admin can manage client access' using errcode='42501';
 end if;
 if p_active then
  select lower(u.email) into v_client_email from auth.users u
  where u.id=p_client_user_id and u.email_confirmed_at is not null;
  if v_client_email is null then raise exception 'A verified client account is required' using errcode='22023'; end if;
  insert into public.event_client_members(event_id,user_id,granted_by,revoked_by,status,granted_at,revoked_at,client_email)
  values(p_event_id,p_client_user_id,v_actor_id,null,'active',now(),null,v_client_email)
  on conflict(event_id,user_id) do update set granted_by=excluded.granted_by,revoked_by=null,status='active',
    granted_at=now(),revoked_at=null,client_email=excluded.client_email;
 else
  update public.event_client_members set status='revoked',revoked_by=v_actor_id,revoked_at=now()
  where event_id=p_event_id and user_id=p_client_user_id and status='active';
 end if;
end;
$$;
revoke all on function private.set_event_client_access(uuid,uuid,boolean) from public,anon;
grant execute on function private.set_event_client_access(uuid,uuid,boolean) to authenticated;
