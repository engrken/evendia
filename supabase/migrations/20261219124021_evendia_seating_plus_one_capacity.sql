create or replace function private.guard_event_seating_table_write()
returns trigger
language plpgsql
set search_path=''
as $$
declare
  v_assigned integer;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode='28000';
  end if;
  if not exists (
    select 1 from public.workspace_members wm
    join public.events e on e.workspace_id=wm.workspace_id
    join public.event_seating_charts c on c.id=new.chart_id and c.event_id=e.id and c.workspace_id=e.workspace_id
    where wm.workspace_id=new.workspace_id and wm.user_id=auth.uid()
      and wm.role in ('owner','admin','planner','editor')
      and e.id=new.event_id and e.archived_at is null
  ) then
    raise exception 'Seating table access denied' using errcode='42501';
  end if;
  if tg_op='INSERT' then
    new.created_by:=auth.uid();
    new.created_at:=now();
  else
    if new.id is distinct from old.id
      or new.workspace_id is distinct from old.workspace_id
      or new.event_id is distinct from old.event_id
      or new.chart_id is distinct from old.chart_id
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Seating table identity is immutable' using errcode='42501';
    end if;
  end if;
  select (
    count(*) + coalesce(sum(case when r.plus_one_attending then 1 else 0 end),0)
  )::integer into v_assigned
  from public.event_seating_assignments a
  join public.event_guests g on g.id=a.guest_id and g.event_id=a.event_id and g.workspace_id=a.workspace_id
  left join public.event_guest_rsvps r on r.guest_id=a.guest_id and r.event_id=a.event_id and r.workspace_id=a.workspace_id
  where a.table_id=new.id and g.archived_at is null;
  if v_assigned > new.capacity then
    raise exception 'Capacity cannot be lower than the number of assigned seats, including plus-ones' using errcode='23514';
  end if;
  if exists (
    select 1 from public.event_seating_assignments a
    where a.table_id=new.id and a.seat_number is not null and a.seat_number > new.capacity
  ) then
    raise exception 'A seat assignment exceeds the new capacity' using errcode='23514';
  end if;
  new.updated_by:=auth.uid();
  new.updated_at:=now();
  return new;
end;
$$;

create or replace function private.guard_event_seating_assignment_write()
returns trigger
language plpgsql
set search_path=''
as $$
declare
  v_capacity integer;
  v_assigned integer;
  v_party_size integer;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode='28000';
  end if;
  if not exists (
    select 1 from public.workspace_members wm
    join public.events e on e.workspace_id=wm.workspace_id
    where wm.workspace_id=new.workspace_id and wm.user_id=auth.uid()
      and wm.role in ('owner','admin','planner','editor')
      and e.id=new.event_id and e.archived_at is null
  ) then
    raise exception 'Seating assignment access denied' using errcode='42501';
  end if;
  if tg_op='INSERT' then
    new.created_by:=auth.uid();
    new.created_at:=now();
  else
    if new.id is distinct from old.id
      or new.workspace_id is distinct from old.workspace_id
      or new.event_id is distinct from old.event_id
      or new.guest_id is distinct from old.guest_id
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Seating assignment identity is immutable' using errcode='42501';
    end if;
  end if;

  select t.capacity into v_capacity
  from public.event_seating_tables t
  where t.id=new.table_id and t.event_id=new.event_id
    and t.workspace_id=new.workspace_id
  for update;
  if v_capacity is null then
    raise exception 'The selected table is unavailable' using errcode='23503';
  end if;

  if not exists (
    select 1 from public.event_guests g
    where g.id=new.guest_id and g.event_id=new.event_id
      and g.workspace_id=new.workspace_id and g.archived_at is null
  ) then
    raise exception 'The selected guest is unavailable' using errcode='23503';
  end if;
  if exists (
    select 1 from public.event_guest_rsvps r
    where r.guest_id=new.guest_id and r.event_id=new.event_id
      and r.workspace_id=new.workspace_id and r.response='declined'
  ) then
    raise exception 'Guests who declined cannot be assigned to a table' using errcode='23514';
  end if;
  if new.seat_number is not null and new.seat_number > v_capacity then
    raise exception 'The selected seat number exceeds table capacity' using errcode='23514';
  end if;

  select 1 + case when coalesce(r.plus_one_attending,false) then 1 else 0 end
    into v_party_size
  from public.event_guest_rsvps r
  where r.guest_id=new.guest_id and r.event_id=new.event_id
    and r.workspace_id=new.workspace_id;
  v_party_size:=coalesce(v_party_size,1);

  select (
    count(*) + coalesce(sum(case when r.plus_one_attending then 1 else 0 end),0)
  )::integer into v_assigned
  from public.event_seating_assignments a
  join public.event_guests g on g.id=a.guest_id and g.event_id=a.event_id and g.workspace_id=a.workspace_id
  left join public.event_guest_rsvps r on r.guest_id=a.guest_id and r.event_id=a.event_id and r.workspace_id=a.workspace_id
  where a.table_id=new.table_id and g.archived_at is null
    and (tg_op='INSERT' or a.id<>old.id);
  if (tg_op='INSERT' or new.table_id is distinct from old.table_id) and v_assigned + v_party_size > v_capacity then
    raise exception 'This table does not have enough seats for this guest and plus-one' using errcode='23514';
  end if;

  new.updated_by:=auth.uid();
  new.updated_at:=now();
  return new;
end;
$$;
