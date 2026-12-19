create table public.event_households (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 500),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint event_households_id_event_workspace_unique unique (id, event_id, workspace_id)
);

create unique index event_households_active_name_unique
  on public.event_households (event_id, lower(trim(name)))
  where archived_at is null;
create index event_households_event_created_idx
  on public.event_households (event_id, created_at desc);

create table public.event_guests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  household_id uuid,
  first_name text not null check (char_length(trim(first_name)) between 1 and 100),
  last_name text not null default '' check (char_length(trim(last_name)) <= 100),
  email text check (email is null or char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) <= 40),
  guest_type text not null default 'adult' check (guest_type in ('adult','child','vendor','other')),
  plus_one_allowed boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 500),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint event_guests_household_same_event_fk
    foreign key (household_id, event_id, workspace_id)
    references public.event_households(id, event_id, workspace_id)
    on delete restrict
);

create unique index event_guests_active_duplicate_unique
  on public.event_guests (
    event_id,
    lower(trim(first_name)),
    lower(trim(last_name)),
    coalesce(household_id::text, ''),
    coalesce(lower(trim(email)), '')
  )
  where archived_at is null;
create index event_guests_event_created_idx
  on public.event_guests (event_id, created_at desc);
create index event_guests_household_idx
  on public.event_guests (household_id)
  where household_id is not null;

create table public.event_guest_audit (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  entity_type text not null check (entity_type in ('guest','household')),
  entity_id uuid not null,
  action text not null check (action in ('created','updated')),
  changed_fields text[] not null default '{}',
  actor_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index event_guest_audit_event_created_idx
  on public.event_guest_audit (event_id, created_at desc);

alter table public.event_households enable row level security;
alter table public.event_guests enable row level security;
alter table public.event_guest_audit enable row level security;

create policy event_households_select_editors
on public.event_households for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_households.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_households.event_id and e.workspace_id = event_households.workspace_id
  )
);

create policy event_households_insert_editors
on public.event_households for insert to authenticated
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_households.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_households.event_id and e.workspace_id = event_households.workspace_id
      and e.archived_at is null
  )
);

create policy event_households_update_editors
on public.event_households for update to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_households.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_households.event_id and e.workspace_id = event_households.workspace_id
      and e.archived_at is null
  )
)
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_households.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_households.event_id and e.workspace_id = event_households.workspace_id
      and e.archived_at is null
  )
);

create policy event_guests_select_editors
on public.event_guests for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_guests.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_guests.event_id and e.workspace_id = event_guests.workspace_id
  )
);

create policy event_guests_insert_editors
on public.event_guests for insert to authenticated
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_guests.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_guests.event_id and e.workspace_id = event_guests.workspace_id
      and e.archived_at is null
  )
  and (
    event_guests.household_id is null
    or exists (
      select 1 from public.event_households h
      where h.id = event_guests.household_id
        and h.event_id = event_guests.event_id
        and h.workspace_id = event_guests.workspace_id
        and h.archived_at is null
    )
  )
);

create policy event_guests_update_editors
on public.event_guests for update to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_guests.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_guests.event_id and e.workspace_id = event_guests.workspace_id
      and e.archived_at is null
  )
)
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_guests.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id = event_guests.event_id and e.workspace_id = event_guests.workspace_id
      and e.archived_at is null
  )
  and (
    event_guests.household_id is null
    or exists (
      select 1 from public.event_households h
      where h.id = event_guests.household_id
        and h.event_id = event_guests.event_id
        and h.workspace_id = event_guests.workspace_id
        and h.archived_at is null
    )
  )
);

create policy event_guest_audit_select_editors
on public.event_guest_audit for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = event_guest_audit.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

revoke all on public.event_households, public.event_guests, public.event_guest_audit from public, anon;
grant select, insert, update on public.event_households, public.event_guests to authenticated;
grant select on public.event_guest_audit to authenticated;
grant usage, select on sequence public.event_guest_audit_id_seq to authenticated;

create or replace function private.log_event_people_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := '{}'::jsonb;
  v_new jsonb := to_jsonb(new);
  v_key text;
  v_changed text[] := '{}';
  v_action text;
  v_entity_type text;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;

  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_action := 'updated';
  else
    v_action := 'created';
  end if;

  v_entity_type := case when tg_table_name = 'event_guests' then 'guest' else 'household' end;

  for v_key in select key from jsonb_each(v_new) loop
    if v_key not in ('id','workspace_id','event_id','created_by','updated_by','created_at','updated_at')
      and v_old -> v_key is distinct from v_new -> v_key then
      v_changed := array_append(v_changed, v_key);
    end if;
  end loop;

  if cardinality(v_changed) > 0 then
    insert into public.event_guest_audit
      (workspace_id,event_id,entity_type,entity_id,action,changed_fields,actor_id)
    values
      (new.workspace_id,new.event_id,v_entity_type,new.id,v_action,v_changed,auth.uid());
  end if;

  return new;
end;
$$;
revoke all on function private.log_event_people_audit() from public, anon, authenticated;

create trigger event_guests_audit_after_write
after insert or update on public.event_guests
for each row execute function private.log_event_people_audit();

create trigger event_households_audit_after_write
after insert or update on public.event_households
for each row execute function private.log_event_people_audit();
