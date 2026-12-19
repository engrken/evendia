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
  if p_event_id is null or p_guest_id is null
    or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid invitation parameters' using errcode = '22023';
  end if;
  if p_expires_at is null or p_expires_at <= now() or p_expires_at > now() + interval '90 days' then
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

create or replace function private.submit_public_event_rsvp_impl(
  p_token text,
  p_response text,
  p_plus_one_attending boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation_id uuid;
  v_workspace_id uuid;
  v_event_id uuid;
  v_guest_id uuid;
  v_plus_one_allowed boolean;
  v_attempts integer;
  v_rsvp public.event_guest_rsvps%rowtype;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return jsonb_build_object('ok', false, 'reason', 'unavailable');
  end if;
  if p_response is null or p_response not in ('attending','declined','undecided')
    or p_plus_one_attending is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_response');
  end if;

  select i.id, i.workspace_id, i.event_id, g.id, g.plus_one_allowed
  into v_invitation_id, v_workspace_id, v_event_id, v_guest_id, v_plus_one_allowed
  from public.event_invitations i
  join public.event_guests g
    on g.id = i.guest_id and g.event_id = i.event_id and g.workspace_id = i.workspace_id
  join public.events e
    on e.id = i.event_id and e.workspace_id = i.workspace_id
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and i.revoked_at is null
    and i.expires_at > now()
    and g.archived_at is null
    and e.archived_at is null
  limit 1
  for update of i;

  if v_invitation_id is null then
    return jsonb_build_object('ok', false, 'reason', 'unavailable');
  end if;

  insert into private.event_invitation_rate_limits(invitation_id,window_started_at,attempts,updated_at)
  values(v_invitation_id,now(),1,now())
  on conflict(invitation_id) do update
    set window_started_at = case
          when private.event_invitation_rate_limits.window_started_at <= now() - interval '15 minutes' then now()
          else private.event_invitation_rate_limits.window_started_at end,
        attempts = case
          when private.event_invitation_rate_limits.window_started_at <= now() - interval '15 minutes' then 1
          else private.event_invitation_rate_limits.attempts + 1 end,
        updated_at = now()
  returning attempts into v_attempts;

  if v_attempts > 10 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;

  if p_plus_one_attending and (not v_plus_one_allowed or p_response <> 'attending') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_response');
  end if;

  insert into public.event_guest_rsvps
    (workspace_id,event_id,guest_id,invitation_id,response,plus_one_attending,responded_at)
  values
    (v_workspace_id,v_event_id,v_guest_id,v_invitation_id,p_response,p_plus_one_attending,now())
  on conflict (guest_id) do update set
    invitation_id = excluded.invitation_id,
    response = excluded.response,
    plus_one_attending = excluded.plus_one_attending,
    responded_at = now(),
    updated_at = now()
  returning * into v_rsvp;

  return jsonb_build_object(
    'ok', true,
    'rsvp', jsonb_build_object(
      'response', v_rsvp.response,
      'plus_one_attending', v_rsvp.plus_one_attending,
      'responded_at', v_rsvp.responded_at
    )
  );
end;
$$;
revoke all on function private.submit_public_event_rsvp_impl(text,text,boolean) from public;
grant execute on function private.submit_public_event_rsvp_impl(text,text,boolean) to anon, authenticated;
