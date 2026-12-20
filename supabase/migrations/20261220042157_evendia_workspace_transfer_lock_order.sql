-- Consistent row-lock order for ownership transfer creation and acceptance.
-- Both paths lock the pending transfer row before the workspace row.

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

  perform 1 from public.workspace_ownership_transfers t
  where t.workspace_id=p_workspace_id and t.status='pending'
  for update;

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
