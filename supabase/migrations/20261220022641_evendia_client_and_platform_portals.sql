-- Evendia access portals: tenant-scoped event clients and global platform administrators.
-- Clients receive read-only access to explicitly assigned active events.
-- Platform administration is an independent grant and requires an AAL2 session.

create table public.event_client_members (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  revoked_by uuid references auth.users(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (event_id, user_id),
  constraint event_client_members_revocation_state check (
    (status = 'active' and revoked_at is null and revoked_by is null)
    or (status = 'revoked' and revoked_at is not null)
  )
);
create index event_client_members_user_status_idx on public.event_client_members(user_id, status, event_id);
alter table public.event_client_members enable row level security;
revoke all on public.event_client_members from public, anon, authenticated;
grant select on public.event_client_members to authenticated;
create policy event_client_members_select_own on public.event_client_members
for select to authenticated using (user_id = (select auth.uid()));

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete restrict,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from public, anon, authenticated;
grant select, insert, update, delete on public.platform_admins to service_role;

create or replace function private.has_platform_admin_grant()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()));
$$;
revoke all on function private.has_platform_admin_grant() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.has_platform_admin_grant() to authenticated;

create or replace function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.has_platform_admin_grant()
    and coalesce((select auth.jwt() ->> 'aal') = 'aal2', false);
$$;
revoke all on function private.is_platform_admin() from public, anon;
grant execute on function private.is_platform_admin() to authenticated;

create or replace function public.has_platform_admin_grant()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.has_platform_admin_grant(); $$;
revoke all on function public.has_platform_admin_grant() from public, anon, authenticated;
grant execute on function public.has_platform_admin_grant() to authenticated;

create or replace function public.is_platform_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_platform_admin(); $$;
revoke all on function public.is_platform_admin() from public, anon, authenticated;
grant execute on function public.is_platform_admin() to authenticated;

create or replace function private.set_event_client_access(p_event_id uuid, p_client_user_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_actor_id uuid := auth.uid();
begin
  if v_actor_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_event_id is null or p_client_user_id is null or p_active is null then
    raise exception 'Event, client account, and access state are required' using errcode = '22004';
  end if;
  if not exists (
    select 1 from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id = p_event_id and e.archived_at is null
      and wm.user_id = v_actor_id and wm.role in ('owner', 'admin')
  ) then
    raise exception 'Only the event workspace owner or admin can manage client access' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_client_user_id) then
    raise exception 'Client account not found' using errcode = '22023';
  end if;
  if p_active then
    insert into public.event_client_members(event_id,user_id,granted_by,revoked_by,status,granted_at,revoked_at)
    values(p_event_id,p_client_user_id,v_actor_id,null,'active',now(),null)
    on conflict(event_id,user_id) do update set
      granted_by=excluded.granted_by, revoked_by=null, status='active', granted_at=now(), revoked_at=null;
  else
    update public.event_client_members set status='revoked',revoked_by=v_actor_id,revoked_at=now()
    where event_id=p_event_id and user_id=p_client_user_id and status='active';
  end if;
end;
$$;
revoke all on function private.set_event_client_access(uuid,uuid,boolean) from public, anon;
grant execute on function private.set_event_client_access(uuid,uuid,boolean) to authenticated;

create or replace function public.set_event_client_access(p_event_id uuid,p_client_user_id uuid,p_active boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.set_event_client_access(p_event_id,p_client_user_id,p_active); $$;
revoke all on function public.set_event_client_access(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.set_event_client_access(uuid,uuid,boolean) to authenticated;

drop policy if exists events_select_workspace_members on public.events;
drop policy if exists "events_select_workspace_members" on public.events;
create policy events_select_workspace_or_event_clients on public.events
for select to authenticated
using (
  exists(select 1 from public.workspace_members wm
    where wm.workspace_id=events.workspace_id and wm.user_id=(select auth.uid()))
  or exists(select 1 from public.event_client_members ecm
    where ecm.event_id=events.id and ecm.user_id=(select auth.uid()) and ecm.status='active')
);
