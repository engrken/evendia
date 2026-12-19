create or replace function private.issue_event_invitation_impl(
  p_event_id uuid,
  p_guest_id uuid,
  p_token_hash text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_invitation_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid invitation token hash' using errcode = '22023';
  end if;
  if p_expires_at <= now() or p_expires_at > now() + interval '90 days' then
    raise exception 'Invitation expiry must be within the next 90 days' using errcode = '22023';
  end if;

  select e.workspace_id into v_workspace_id
  from public.events e
  join public.workspace_members wm on wm.workspace_id = e.workspace_id
  where e.id = p_event_id
    and e.archived_at is null
    and wm.user_id = auth.uid()
    and wm.role in ('owner','admin','planner','editor')
  limit 1;

  if v_workspace_id is null then
    raise exception 'Event invitation access denied' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.event_guests g
    where g.id = p_guest_id and g.event_id = p_event_id
      and g.workspace_id = v_workspace_id and g.archived_at is null
  ) then
    raise exception 'Active event guest not found' using errcode = 'P0002';
  end if;

  update public.event_invitations
  set revoked_at = now()
  where guest_id = p_guest_id and event_id = p_event_id and revoked_at is null;

  insert into public.event_invitations
    (workspace_id,event_id,guest_id,token_hash,expires_at,issued_by)
  values
    (v_workspace_id,p_event_id,p_guest_id,p_token_hash,p_expires_at,auth.uid())
  returning id into v_invitation_id;

  return v_invitation_id;
end;
$$;
revoke all on function private.issue_event_invitation_impl(uuid,uuid,text,timestamptz) from public;
grant execute on function private.issue_event_invitation_impl(uuid,uuid,text,timestamptz) to authenticated;

create or replace function public.issue_event_invitation(
  p_event_id uuid,
  p_guest_id uuid,
  p_token_hash text,
  p_expires_at timestamptz
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.issue_event_invitation_impl(p_event_id,p_guest_id,p_token_hash,p_expires_at);
$$;
revoke all on function public.issue_event_invitation(uuid,uuid,text,timestamptz) from public;
grant execute on function public.issue_event_invitation(uuid,uuid,text,timestamptz) to authenticated;

create or replace function private.revoke_event_invitation_impl(p_event_id uuid,p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_authorized boolean;
  v_revoked integer;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;

  select exists(
    select 1 from public.events e
    join public.workspace_members wm on wm.workspace_id=e.workspace_id
    where e.id=p_event_id and e.archived_at is null
      and wm.user_id=auth.uid()
      and wm.role in ('owner','admin','planner','editor')
  ) into v_authorized;
  if not v_authorized then
    raise exception 'Event invitation access denied' using errcode = '42501';
  end if;

  update public.event_invitations
  set revoked_at=now()
  where id=p_invitation_id and event_id=p_event_id and revoked_at is null;
  get diagnostics v_revoked = row_count;
  return v_revoked = 1;
end;
$$;
revoke all on function private.revoke_event_invitation_impl(uuid,uuid) from public;
grant execute on function private.revoke_event_invitation_impl(uuid,uuid) to authenticated;

create or replace function public.revoke_event_invitation(p_event_id uuid,p_invitation_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.revoke_event_invitation_impl(p_event_id,p_invitation_id);
$$;
revoke all on function public.revoke_event_invitation(uuid,uuid) from public;
grant execute on function public.revoke_event_invitation(uuid,uuid) to authenticated;
