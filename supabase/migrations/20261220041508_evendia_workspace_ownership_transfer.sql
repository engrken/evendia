-- Multi-workspace ownership transfer.
-- Workspace creator remains immutable provenance; current ownership is represented
-- by the single workspace_members row whose role is 'owner'.

create unique index if not exists workspace_members_one_owner_per_workspace_uq
on public.workspace_members(workspace_id)
where role='owner';

create table public.workspace_ownership_transfers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  from_owner_user_id uuid not null references auth.users(id) on delete restrict,
  target_user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','cancelled','expired')),
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  declined_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint workspace_ownership_transfer_distinct_users
    check (from_owner_user_id <> target_user_id),
  constraint workspace_ownership_transfer_acceptance_state
    check (
      (status <> 'accepted' and accepted_at is null and accepted_by is null)
      or (status = 'accepted' and accepted_at is not null and accepted_by = target_user_id)
    )
);
create unique index workspace_ownership_transfers_one_pending_per_workspace_uq
  on public.workspace_ownership_transfers(workspace_id)
  where status='pending';
create index workspace_ownership_transfers_target_pending_idx
  on public.workspace_ownership_transfers(target_user_id,expires_at)
  where status='pending';
create index workspace_ownership_transfers_from_owner_idx
  on public.workspace_ownership_transfers(from_owner_user_id,requested_at desc);

alter table public.workspace_ownership_transfers enable row level security;
revoke all on public.workspace_ownership_transfers from public,anon,authenticated;

create or replace function private_workspace_api.create_workspace_ownership_transfer(
  p_workspace_id uuid,
  p_target_user_id uuid
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_owner uuid;
  v_target_role text;
  v_transfer_id uuid;
  v_expiry timestamptz;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_workspace_id is null or p_target_user_id is null or p_target_user_id=v_actor then
    raise exception 'Choose another active workspace member' using errcode='22023';
  end if;
  perform 1 from public.workspaces w where w.id=p_workspace_id for update;
  if not found then raise exception 'Workspace not found' using errcode='P0002'; end if;

  select wm.user_id into v_owner
  from public.workspace_members wm
  where wm.workspace_id=p_workspace_id and wm.role='owner'
  for update;
  if not found or v_owner<>v_actor then
    raise exception 'Only the current workspace owner can propose an ownership transfer' using errcode='42501';
  end if;

  select wm.role into v_target_role
  from public.workspace_members wm
  where wm.workspace_id=p_workspace_id and wm.user_id=p_target_user_id
  for update;
  if not found or v_target_role='owner' then
    raise exception 'The selected recipient must already be a non-owner member of this workspace' using errcode='22023';
  end if;

  update public.workspace_ownership_transfers
  set status='expired',updated_at=now()
  where workspace_id=p_workspace_id and status='pending' and expires_at<=now();
  if exists(select 1 from public.workspace_ownership_transfers where workspace_id=p_workspace_id and status='pending') then
    raise exception 'An ownership transfer is already awaiting a response' using errcode='23505';
  end if;

  v_expiry:=now()+interval '7 days';
  insert into public.workspace_ownership_transfers(workspace_id,from_owner_user_id,target_user_id,expires_at)
  values(p_workspace_id,v_actor,p_target_user_id,v_expiry)
  returning id into v_transfer_id;

  return jsonb_build_object('transfer_id',v_transfer_id,'workspace_id',p_workspace_id,'target_user_id',p_target_user_id,'expires_at',v_expiry);
end;
$$;
revoke all on function private_workspace_api.create_workspace_ownership_transfer(uuid,uuid) from public,anon,authenticated;
grant execute on function private_workspace_api.create_workspace_ownership_transfer(uuid,uuid) to authenticated;

create or replace function private_workspace_api.get_workspace_ownership_transfer(p_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_transfer jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not exists(
    select 1 from public.workspace_members wm
    where wm.workspace_id=p_workspace_id and wm.user_id=auth.uid() and wm.role='owner'
  ) then
    raise exception 'Only the current workspace owner can view its ownership transfer' using errcode='42501';
  end if;
  select jsonb_build_object(
    'id',t.id,'target_user_id',t.target_user_id,'target_email',u.email,
    'target_display_name',p.display_name,'requested_at',t.requested_at,'expires_at',t.expires_at
  ) into v_transfer
  from public.workspace_ownership_transfers t
  join auth.users u on u.id=t.target_user_id
  left join public.profiles p on p.user_id=t.target_user_id
  where t.workspace_id=p_workspace_id
    and t.from_owner_user_id=auth.uid()
    and t.status='pending' and t.expires_at>now()
  order by t.requested_at desc limit 1;
  return v_transfer;
end;
$$;
revoke all on function private_workspace_api.get_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function private_workspace_api.get_workspace_ownership_transfer(uuid) to authenticated;

create or replace function private_workspace_api.cancel_workspace_ownership_transfer(p_transfer_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_workspace_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select t.workspace_id into v_workspace_id
  from public.workspace_ownership_transfers t
  where t.id=p_transfer_id and t.from_owner_user_id=auth.uid() and t.status='pending'
  for update;
  if not found then raise exception 'Pending ownership transfer not found' using errcode='P0002'; end if;
  if not exists(
    select 1 from public.workspace_members wm
    where wm.workspace_id=v_workspace_id and wm.user_id=auth.uid() and wm.role='owner'
  ) then
    raise exception 'Only the current workspace owner can cancel this transfer' using errcode='42501';
  end if;
  update public.workspace_ownership_transfers
  set status='cancelled',cancelled_at=now(),updated_at=now()
  where id=p_transfer_id and status='pending';
  return true;
end;
$$;
revoke all on function private_workspace_api.cancel_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function private_workspace_api.cancel_workspace_ownership_transfer(uuid) to authenticated;

create or replace function private_workspace_api.accept_workspace_ownership_transfer(p_transfer_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_workspace_id uuid;
  v_from_owner uuid;
  v_status text;
  v_expires_at timestamptz;
  v_target_role text;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select t.workspace_id,t.from_owner_user_id,t.status,t.expires_at
  into v_workspace_id,v_from_owner,v_status,v_expires_at
  from public.workspace_ownership_transfers t
  where t.id=p_transfer_id and t.target_user_id=v_actor
  for update;
  if not found then raise exception 'This ownership offer is not assigned to your account' using errcode='42501'; end if;
  if v_status<>'pending' then raise exception 'This ownership offer is no longer pending' using errcode='22023'; end if;
  if v_expires_at<=now() then
    update public.workspace_ownership_transfers set status='expired',updated_at=now()
    where id=p_transfer_id and status='pending';
    return jsonb_build_object('status','expired');
  end if;

  perform 1 from public.workspaces w where w.id=v_workspace_id for update;
  if not found then raise exception 'The workspace no longer exists' using errcode='P0002'; end if;
  perform 1 from public.workspace_members wm
  where wm.workspace_id=v_workspace_id and wm.user_id=v_from_owner and wm.role='owner'
  for update;
  if not found then
    raise exception 'The previous owner is no longer the current owner. Contact workspace support.' using errcode='42501';
  end if;
  select wm.role into v_target_role from public.workspace_members wm
  where wm.workspace_id=v_workspace_id and wm.user_id=v_actor
  for update;
  if not found or v_target_role='owner' then
    raise exception 'You must remain an active, non-owner member of this workspace to accept ownership' using errcode='42501';
  end if;

  update public.workspace_members set role='admin'
  where workspace_id=v_workspace_id and user_id=v_from_owner and role='owner';
  update public.workspace_members set role='owner'
  where workspace_id=v_workspace_id and user_id=v_actor and role=v_target_role;
  update public.workspace_ownership_transfers
  set status='accepted',accepted_at=now(),accepted_by=v_actor,updated_at=now()
  where id=p_transfer_id and status='pending';
  return jsonb_build_object('workspace_id',v_workspace_id,'status','accepted');
end;
$$;
revoke all on function private_workspace_api.accept_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function private_workspace_api.accept_workspace_ownership_transfer(uuid) to authenticated;

create or replace function private_workspace_api.decline_workspace_ownership_transfer(p_transfer_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  update public.workspace_ownership_transfers
  set status='declined',declined_at=now(),updated_at=now()
  where id=p_transfer_id and target_user_id=auth.uid() and status='pending' and expires_at>now();
  if not found then raise exception 'This ownership offer is not available to your account' using errcode='42501'; end if;
  return true;
end;
$$;
revoke all on function private_workspace_api.decline_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function private_workspace_api.decline_workspace_ownership_transfer(uuid) to authenticated;

create or replace function private_workspace_api.list_my_workspace_ownership_transfers()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_items jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.requested_at desc),'[]'::jsonb)
  into v_items
  from (
    select t.id,t.workspace_id,w.name as workspace_name,t.from_owner_user_id,
      coalesce(p.display_name,u.email,'Workspace owner') as from_owner_name,
      u.email as from_owner_email,t.requested_at,t.expires_at
    from public.workspace_ownership_transfers t
    join public.workspaces w on w.id=t.workspace_id
    join auth.users u on u.id=t.from_owner_user_id
    left join public.profiles p on p.user_id=t.from_owner_user_id
    where t.target_user_id=auth.uid() and t.status='pending' and t.expires_at>now()
      and exists(select 1 from public.workspace_members target
        where target.workspace_id=t.workspace_id and target.user_id=auth.uid() and target.role<>'owner')
      and exists(select 1 from public.workspace_members owner
        where owner.workspace_id=t.workspace_id and owner.user_id=t.from_owner_user_id and owner.role='owner')
  ) q;
  return jsonb_build_object('transfers',v_items);
end;
$$;
revoke all on function private_workspace_api.list_my_workspace_ownership_transfers() from public,anon,authenticated;
grant execute on function private_workspace_api.list_my_workspace_ownership_transfers() to authenticated;

create or replace function public.create_workspace_ownership_transfer(p_workspace_id uuid,p_target_user_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private_workspace_api.create_workspace_ownership_transfer(p_workspace_id,p_target_user_id); $$;
revoke all on function public.create_workspace_ownership_transfer(uuid,uuid) from public,anon,authenticated;
grant execute on function public.create_workspace_ownership_transfer(uuid,uuid) to authenticated;

create or replace function public.get_workspace_ownership_transfer(p_workspace_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private_workspace_api.get_workspace_ownership_transfer(p_workspace_id); $$;
revoke all on function public.get_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function public.get_workspace_ownership_transfer(uuid) to authenticated;

create or replace function public.cancel_workspace_ownership_transfer(p_transfer_id uuid)
returns boolean language sql security invoker set search_path=''
as $$ select private_workspace_api.cancel_workspace_ownership_transfer(p_transfer_id); $$;
revoke all on function public.cancel_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function public.cancel_workspace_ownership_transfer(uuid) to authenticated;

create or replace function public.accept_workspace_ownership_transfer(p_transfer_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private_workspace_api.accept_workspace_ownership_transfer(p_transfer_id); $$;
revoke all on function public.accept_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function public.accept_workspace_ownership_transfer(uuid) to authenticated;

create or replace function public.decline_workspace_ownership_transfer(p_transfer_id uuid)
returns boolean language sql security invoker set search_path=''
as $$ select private_workspace_api.decline_workspace_ownership_transfer(p_transfer_id); $$;
revoke all on function public.decline_workspace_ownership_transfer(uuid) from public,anon,authenticated;
grant execute on function public.decline_workspace_ownership_transfer(uuid) to authenticated;

create or replace function public.list_my_workspace_ownership_transfers()
returns jsonb language sql security invoker set search_path=''
as $$ select private_workspace_api.list_my_workspace_ownership_transfers(); $$;
revoke all on function public.list_my_workspace_ownership_transfers() from public,anon,authenticated;
grant execute on function public.list_my_workspace_ownership_transfers() to authenticated;
