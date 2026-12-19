create or replace function public.assign_event_household_to_table(
  p_event_id uuid,
  p_household_id uuid,
  p_table_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_household_name text;
  v_table_id uuid;
  v_guest record;
  v_existing_table_id uuid;
  v_member_count integer := 0;
  v_inserted_count integer := 0;
  v_existing_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;

  select e.workspace_id
    into v_workspace_id
  from public.events e
  join public.workspace_members wm
    on wm.workspace_id = e.workspace_id
  where e.id = p_event_id
    and e.archived_at is null
    and wm.user_id = auth.uid()
    and wm.role in ('owner','admin','planner','editor');

  if v_workspace_id is null then
    raise exception 'Household seating access denied' using errcode = '42501';
  end if;

  select h.name
    into v_household_name
  from public.event_households h
  where h.id = p_household_id
    and h.event_id = p_event_id
    and h.workspace_id = v_workspace_id
    and h.archived_at is null
  for update;

  if not found then
    raise exception 'This active household is unavailable' using errcode = '23503';
  end if;

  select t.id
    into v_table_id
  from public.event_seating_tables t
  where t.id = p_table_id
    and t.event_id = p_event_id
    and t.workspace_id = v_workspace_id
  for update;

  if not found then
    raise exception 'The selected table is unavailable' using errcode = '23503';
  end if;

  for v_guest in
    select
      g.id,
      coalesce(r.response, 'awaiting') as response
    from public.event_guests g
    left join public.event_guest_rsvps r
      on r.guest_id = g.id
      and r.event_id = g.event_id
      and r.workspace_id = g.workspace_id
    where g.household_id = p_household_id
      and g.event_id = p_event_id
      and g.workspace_id = v_workspace_id
      and g.archived_at is null
    order by g.id
    for update of g
  loop
    if v_guest.response = 'declined' then
      continue;
    end if;

    v_member_count := v_member_count + 1;

    select a.table_id
      into v_existing_table_id
    from public.event_seating_assignments a
    where a.guest_id = v_guest.id
      and a.event_id = p_event_id
      and a.workspace_id = v_workspace_id;

    if found then
      if v_existing_table_id is distinct from p_table_id then
        raise exception 'This household already has guests seated at different tables. Move existing assignments to one table before assigning the household.'
          using errcode = '23514';
      end if;
      v_existing_count := v_existing_count + 1;
    else
      insert into public.event_seating_assignments (
        workspace_id,
        event_id,
        guest_id,
        table_id,
        seat_number,
        created_by,
        updated_by
      ) values (
        v_workspace_id,
        p_event_id,
        v_guest.id,
        p_table_id,
        null,
        auth.uid(),
        auth.uid()
      );
      v_inserted_count := v_inserted_count + 1;
    end if;
  end loop;

  if v_member_count = 0 then
    raise exception 'This household has no active guests who can be seated' using errcode = '23514';
  end if;

  return jsonb_build_object(
    'household_name', v_household_name,
    'member_count', v_member_count,
    'assigned_count', v_inserted_count,
    'already_assigned_count', v_existing_count
  );
end;
$$;

revoke all on function public.assign_event_household_to_table(uuid, uuid, uuid) from public, anon;
grant execute on function public.assign_event_household_to_table(uuid, uuid, uuid) to authenticated;
