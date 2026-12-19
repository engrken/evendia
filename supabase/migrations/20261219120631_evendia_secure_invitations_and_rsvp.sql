alter table public.event_guests
  add constraint event_guests_id_event_workspace_unique unique (id, event_id, workspace_id);

create table public.event_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  guest_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  issued_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint event_invitations_guest_event_workspace_fk
    foreign key (guest_id, event_id, workspace_id)
    references public.event_guests(id, event_id, workspace_id) on delete restrict,
  constraint event_invitations_id_event_workspace_unique unique (id, event_id, workspace_id),
  constraint event_invitations_expiry_future check (expires_at > created_at)
);
create unique index event_invitations_one_unrevoked_per_guest
  on public.event_invitations (guest_id) where revoked_at is null;
create index event_invitations_event_created_idx
  on public.event_invitations (event_id, created_at desc);

create table public.event_guest_rsvps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  guest_id uuid not null,
  invitation_id uuid not null,
  response text not null check (response in ('attending','declined','undecided')),
  plus_one_attending boolean not null default false,
  responded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_guest_rsvps_guest_event_workspace_fk
    foreign key (guest_id, event_id, workspace_id)
    references public.event_guests(id, event_id, workspace_id) on delete restrict,
  constraint event_guest_rsvps_invitation_event_workspace_fk
    foreign key (invitation_id, event_id, workspace_id)
    references public.event_invitations(id, event_id, workspace_id) on delete restrict,
  constraint event_guest_rsvps_one_per_guest unique (guest_id),
  constraint event_guest_rsvps_plus_one_only_when_attending
    check (response = 'attending' or plus_one_attending = false)
);
create index event_guest_rsvps_event_response_idx
  on public.event_guest_rsvps (event_id, response);

alter table public.event_invitations enable row level security;
alter table public.event_guest_rsvps enable row level security;

create policy event_invitations_select_editors
on public.event_invitations for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_invitations.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

create policy event_invitations_insert_editors
on public.event_invitations for insert to authenticated
with check (
  issued_by = (select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_invitations.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_invitations.event_id
      and e.workspace_id = event_invitations.workspace_id
      and e.archived_at is null
  )
  and exists (
    select 1 from public.event_guests g
    where g.id = event_invitations.guest_id
      and g.event_id = event_invitations.event_id
      and g.workspace_id = event_invitations.workspace_id
      and g.archived_at is null
  )
);

create policy event_invitations_update_editors
on public.event_invitations for update to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_invitations.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
)
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_invitations.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

create policy event_guest_rsvps_select_editors
on public.event_guest_rsvps for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_guest_rsvps.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

revoke all on public.event_invitations, public.event_guest_rsvps from public, anon;
grant select, insert, update on public.event_invitations to authenticated;
grant select on public.event_guest_rsvps to authenticated;

create or replace function private.enforce_event_invitation_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;
  if tg_op = 'INSERT' then
    new.issued_by := auth.uid();
    new.created_at := now();
  else
    if new.id is distinct from old.id
      or new.workspace_id is distinct from old.workspace_id
      or new.event_id is distinct from old.event_id
      or new.guest_id is distinct from old.guest_id
      or new.token_hash is distinct from old.token_hash
      or new.expires_at is distinct from old.expires_at
      or new.issued_by is distinct from old.issued_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Invitation identity and expiry are immutable' using errcode = '42501';
    end if;
    if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
      raise exception 'A revoked invitation cannot be reactivated' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_event_invitation_write() from public, anon, authenticated;

create trigger event_invitations_write_guard
before insert or update on public.event_invitations
for each row execute function private.enforce_event_invitation_write();

create or replace function public.issue_event_invitation(
  p_event_id uuid,
  p_guest_id uuid,
  p_token_hash text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security invoker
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
revoke all on function public.issue_event_invitation(uuid,uuid,text,timestamptz) from public, anon;
grant execute on function public.issue_event_invitation(uuid,uuid,text,timestamptz) to authenticated;

create table private.event_invitation_rate_limits (
  invitation_id uuid primary key references public.event_invitations(id) on delete cascade,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts > 0),
  updated_at timestamptz not null default now()
);
revoke all on private.event_invitation_rate_limits from public, anon, authenticated;

create or replace function private.get_public_event_invitation_impl(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;

  select jsonb_build_object(
    'event', jsonb_build_object(
      'title', e.title,
      'event_date', e.event_date,
      'venue', e.venue
    ),
    'guest', jsonb_build_object(
      'first_name', g.first_name,
      'last_name', g.last_name,
      'guest_type', g.guest_type,
      'plus_one_allowed', g.plus_one_allowed
    ),
    'expires_at', i.expires_at,
    'rsvp', case when r.id is null then null else jsonb_build_object(
      'response', r.response,
      'plus_one_attending', r.plus_one_attending,
      'responded_at', r.responded_at
    ) end
  )
  into v_result
  from public.event_invitations i
  join public.event_guests g
    on g.id = i.guest_id and g.event_id = i.event_id and g.workspace_id = i.workspace_id
  join public.events e
    on e.id = i.event_id and e.workspace_id = i.workspace_id
  left join public.event_guest_rsvps r
    on r.guest_id = g.id and r.event_id = e.id and r.workspace_id = e.workspace_id
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and i.revoked_at is null
    and i.expires_at > now()
    and g.archived_at is null
    and e.archived_at is null
  limit 1;

  return v_result;
end;
$$;
revoke all on function private.get_public_event_invitation_impl(text) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_public_event_invitation_impl(text) to anon, authenticated;

create or replace function public.get_public_event_invitation(p_token text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.get_public_event_invitation_impl(p_token);
$$;
revoke all on function public.get_public_event_invitation(text) from public;
grant execute on function public.get_public_event_invitation(text) to anon, authenticated;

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
  if p_response not in ('attending','declined','undecided')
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
  for update of i
  limit 1;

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

create or replace function public.submit_public_event_rsvp(
  p_token text,
  p_response text,
  p_plus_one_attending boolean default false
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.submit_public_event_rsvp_impl(p_token,p_response,p_plus_one_attending);
$$;
revoke all on function public.submit_public_event_rsvp(text,text,boolean) from public;
grant execute on function public.submit_public_event_rsvp(text,text,boolean) to anon, authenticated;
