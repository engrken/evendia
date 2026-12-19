create table public.event_seating_charts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  width_m numeric(6,2) not null default 24 check (width_m between 3 and 200),
  height_m numeric(6,2) not null default 18 check (height_m between 3 and 200),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_seating_charts_id_event_workspace_unique unique (id,event_id,workspace_id)
);
create unique index event_seating_charts_active_name_unique
  on public.event_seating_charts(event_id,lower(trim(name)));

create table public.event_seating_tables (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  event_id uuid not null,
  chart_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 60),
  shape text not null default 'round'
    check (shape in ('round','square','rectangle','oval','banquet','u_shape','head_table','sweetheart')),
  capacity integer not null default 8 check (capacity between 1 and 40),
  position_x numeric(5,2) not null default 50 check (position_x between 0 and 100),
  position_y numeric(5,2) not null default 50 check (position_y between 0 and 100),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_seating_tables_chart_event_workspace_fk
    foreign key (chart_id,event_id,workspace_id)
    references public.event_seating_charts(id,event_id,workspace_id) on delete restrict,
  constraint event_seating_tables_id_event_workspace_unique unique (id,event_id,workspace_id)
);
create index event_seating_tables_chart_created_idx
  on public.event_seating_tables(chart_id,created_at);

create table public.event_seating_assignments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  event_id uuid not null,
  guest_id uuid not null,
  table_id uuid not null,
  seat_number integer check (seat_number is null or seat_number between 1 and 40),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_seating_assignments_guest_event_workspace_fk
    foreign key (guest_id,event_id,workspace_id)
    references public.event_guests(id,event_id,workspace_id) on delete restrict,
  constraint event_seating_assignments_table_event_workspace_fk
    foreign key (table_id,event_id,workspace_id)
    references public.event_seating_tables(id,event_id,workspace_id) on delete restrict,
  constraint event_seating_assignments_one_per_guest unique (guest_id,event_id)
);
create unique index event_seating_assignments_seat_unique
  on public.event_seating_assignments(table_id,seat_number)
  where seat_number is not null;
create index event_seating_assignments_event_table_idx
  on public.event_seating_assignments(event_id,table_id);

alter table public.event_seating_charts enable row level security;
alter table public.event_seating_tables enable row level security;
alter table public.event_seating_assignments enable row level security;

create policy event_seating_charts_select_editors
on public.event_seating_charts for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_charts.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);
create policy event_seating_charts_insert_editors
on public.event_seating_charts for insert to authenticated
with check (
  created_by=(select auth.uid())
  and updated_by=(select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_charts.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_charts.event_id
      and e.workspace_id=event_seating_charts.workspace_id
      and e.archived_at is null
  )
);
create policy event_seating_charts_update_editors
on public.event_seating_charts for update to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_charts.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
)
with check (
  updated_by=(select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_charts.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_charts.event_id
      and e.workspace_id=event_seating_charts.workspace_id
      and e.archived_at is null
  )
);

create policy event_seating_tables_select_editors
on public.event_seating_tables for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_tables.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);
create policy event_seating_tables_insert_editors
on public.event_seating_tables for insert to authenticated
with check (
  created_by=(select auth.uid())
  and updated_by=(select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_tables.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_tables.event_id
      and e.workspace_id=event_seating_tables.workspace_id
      and e.archived_at is null
  )
  and exists (
    select 1 from public.event_seating_charts c
    where c.id=event_seating_tables.chart_id
      and c.event_id=event_seating_tables.event_id
      and c.workspace_id=event_seating_tables.workspace_id
  )
);
create policy event_seating_tables_update_editors
on public.event_seating_tables for update to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_tables.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
)
with check (
  updated_by=(select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_tables.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_tables.event_id
      and e.workspace_id=event_seating_tables.workspace_id
      and e.archived_at is null
  )
  and exists (
    select 1 from public.event_seating_charts c
    where c.id=event_seating_tables.chart_id
      and c.event_id=event_seating_tables.event_id
      and c.workspace_id=event_seating_tables.workspace_id
  )
);
create policy event_seating_tables_delete_editors
on public.event_seating_tables for delete to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_tables.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_tables.event_id
      and e.workspace_id=event_seating_tables.workspace_id
      and e.archived_at is null
  )
);

create policy event_seating_assignments_select_editors
on public.event_seating_assignments for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_assignments.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);
create policy event_seating_assignments_insert_editors
on public.event_seating_assignments for insert to authenticated
with check (
  created_by=(select auth.uid())
  and updated_by=(select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_assignments.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_assignments.event_id
      and e.workspace_id=event_seating_assignments.workspace_id
      and e.archived_at is null
  )
);
create policy event_seating_assignments_update_editors
on public.event_seating_assignments for update to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_assignments.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
)
with check (
  updated_by=(select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_assignments.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_assignments.event_id
      and e.workspace_id=event_seating_assignments.workspace_id
      and e.archived_at is null
  )
);
create policy event_seating_assignments_delete_editors
on public.event_seating_assignments for delete to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_seating_assignments.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_seating_assignments.event_id
      and e.workspace_id=event_seating_assignments.workspace_id
      and e.archived_at is null
  )
);

revoke all on public.event_seating_charts,public.event_seating_tables,public.event_seating_assignments from public,anon;
grant select,insert,update on public.event_seating_charts to authenticated;
grant select,insert,update,delete on public.event_seating_tables,public.event_seating_assignments to authenticated;

create or replace function private.guard_event_seating_chart_write()
returns trigger
language plpgsql
set search_path=''
as $$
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
    raise exception 'Seating chart access denied' using errcode='42501';
  end if;
  if tg_op='INSERT' then
    new.created_by:=auth.uid();
    new.created_at:=now();
  else
    if new.id is distinct from old.id
      or new.workspace_id is distinct from old.workspace_id
      or new.event_id is distinct from old.event_id
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Seating chart identity is immutable' using errcode='42501';
    end if;
  end if;
  new.updated_by:=auth.uid();
  new.updated_at:=now();
  return new;
end;
$$;
revoke all on function private.guard_event_seating_chart_write() from public,anon,authenticated;
create trigger event_seating_charts_write_guard
before insert or update on public.event_seating_charts
for each row execute function private.guard_event_seating_chart_write();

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
  select count(*)::integer into v_assigned
  from public.event_seating_assignments a
  join public.event_guests g on g.id=a.guest_id and g.event_id=a.event_id and g.workspace_id=a.workspace_id
  where a.table_id=new.id and g.archived_at is null;
  if v_assigned > new.capacity then
    raise exception 'Capacity cannot be lower than the number of assigned guests' using errcode='23514';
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
revoke all on function private.guard_event_seating_table_write() from public,anon,authenticated;
create trigger event_seating_tables_write_guard
before insert or update on public.event_seating_tables
for each row execute function private.guard_event_seating_table_write();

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
revoke all on function private.guard_event_seating_assignment_write() from public,anon,authenticated;
create trigger event_seating_assignments_write_guard
before insert or update on public.event_seating_assignments
for each row execute function private.guard_event_seating_assignment_write();
