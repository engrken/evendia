-- Event-local timeline and run-of-show, linked to the event checklist.
create schema if not exists private;

create table public.event_schedule_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  schedule_date date not null,
  starts_at time without time zone not null,
  ends_at time without time zone,
  title text not null check (char_length(trim(title)) between 2 and 160),
  details text not null default '' check (char_length(details) <= 2000),
  category text not null default 'other'
    check (category in ('preparation','ceremony','reception','meal','speech','entertainment','photography','transport','other')),
  status text not null default 'planned'
    check (status in ('planned','confirmed','completed','skipped')),
  location text not null default '' check (char_length(location) <= 160),
  assigned_to uuid references auth.users(id) on delete set null,
  linked_task_id uuid,
  is_key_moment boolean not null default false,
  sort_order integer not null default 0 check (sort_order between -100000 and 100000),
  completed_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  archived_by uuid references auth.users(id) on delete set null,
  constraint event_schedule_items_end_after_start check (ends_at is null or ends_at > starts_at),
  constraint event_schedule_items_id_event_workspace_unique unique (id,event_id,workspace_id),
  constraint event_schedule_items_linked_task_fk
    foreign key (linked_task_id,event_id,workspace_id)
    references public.event_planning_tasks(id,event_id,workspace_id)
    on delete set null (linked_task_id)
);

create index event_schedule_items_workspace_event_day_idx
  on public.event_schedule_items(workspace_id,event_id,archived_at,schedule_date,starts_at,sort_order);
create index event_schedule_items_workspace_assignee_idx
  on public.event_schedule_items(workspace_id,assigned_to,schedule_date)
  where assigned_to is not null and archived_at is null;
create index event_schedule_items_linked_task_idx
  on public.event_schedule_items(linked_task_id)
  where linked_task_id is not null;
create table public.event_schedule_item_audit (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  schedule_item_id uuid not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('created','updated','archived','restored')),
  changed_fields text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint event_schedule_item_audit_item_fk
    foreign key (schedule_item_id,event_id,workspace_id)
    references public.event_schedule_items(id,event_id,workspace_id) on delete cascade
);
create index event_schedule_item_audit_event_created_idx
  on public.event_schedule_item_audit(event_id,created_at desc);

alter table public.event_schedule_items enable row level security;
alter table public.event_schedule_item_audit enable row level security;

create policy event_schedule_items_select_members
on public.event_schedule_items for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_schedule_items.workspace_id
      and wm.user_id=(select auth.uid())
  )
  and exists (
    select 1 from public.events e
    where e.id=event_schedule_items.event_id
      and e.workspace_id=event_schedule_items.workspace_id
  )
);

create policy event_schedule_items_insert_editors
on public.event_schedule_items for insert to authenticated
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_schedule_items.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_schedule_items.event_id
      and e.workspace_id=event_schedule_items.workspace_id
      and e.archived_at is null
  )
);

create policy event_schedule_items_update_editors
on public.event_schedule_items for update to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_schedule_items.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_schedule_items.event_id
      and e.workspace_id=event_schedule_items.workspace_id
      and e.archived_at is null
  )
)
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_schedule_items.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
  and exists (
    select 1 from public.events e
    where e.id=event_schedule_items.event_id
      and e.workspace_id=event_schedule_items.workspace_id
      and e.archived_at is null
  )
);

create policy event_schedule_item_audit_select_editors
on public.event_schedule_item_audit for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=event_schedule_item_audit.workspace_id
      and wm.user_id=(select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

revoke all on public.event_schedule_items,public.event_schedule_item_audit from public,anon;
grant select,insert,update on public.event_schedule_items to authenticated;
grant select on public.event_schedule_item_audit to authenticated;

create or replace function private.enforce_event_schedule_item_write()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode='28000';
  end if;

  if not exists (
    select 1
    from public.events e
    join public.workspace_members wm on wm.workspace_id=e.workspace_id
    where e.id=new.event_id
      and e.workspace_id=new.workspace_id
      and e.archived_at is null
      and wm.user_id=auth.uid()
      and wm.role in ('owner','admin','planner','editor')
  ) then
    raise exception 'Event timeline access is required' using errcode='42501';
  end if;

  if new.assigned_to is not null and not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=new.workspace_id
      and wm.user_id=new.assigned_to
  ) then
    raise exception 'Timeline items can only be assigned to active members of this workspace' using errcode='23503';
  end if;

  if new.linked_task_id is not null and not exists (
    select 1 from public.event_planning_tasks t
    where t.id=new.linked_task_id
      and t.event_id=new.event_id
      and t.workspace_id=new.workspace_id
  ) then
    raise exception 'The linked task must belong to this event and workspace' using errcode='23503';
  end if;

  if tg_op='INSERT' then
    new.created_by:=auth.uid();
    new.updated_by:=auth.uid();
    new.created_at:=now();
    new.updated_at:=now();
    if new.status='completed' then new.completed_at:=now(); else new.completed_at:=null; end if;
    new.archived_at:=null;
    new.archived_by:=null;
  else
    if new.id is distinct from old.id
      or new.workspace_id is distinct from old.workspace_id
      or new.event_id is distinct from old.event_id
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Timeline item ownership and identity cannot be reassigned' using errcode='42501';
    end if;

    new.updated_by:=auth.uid();
    new.updated_at:=now();

    if new.status='completed' then
      if old.status is distinct from 'completed' then new.completed_at:=now(); end if;
    else
      new.completed_at:=null;
    end if;

    if new.archived_at is null then
      new.archived_by:=null;
    elsif old.archived_at is distinct from new.archived_at then
      new.archived_by:=auth.uid();
    else
      new.archived_by:=old.archived_by;
    end if;
  end if;

  return new;
end;
$function$;
revoke all on function private.enforce_event_schedule_item_write() from public,anon,authenticated;

create trigger event_schedule_items_write_guard
before insert or update on public.event_schedule_items
for each row execute function private.enforce_event_schedule_item_write();

create or replace function private.log_event_schedule_item_audit()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_old jsonb:='{}'::jsonb;
  v_new jsonb:=to_jsonb(new);
  v_key text;
  v_changed text[]:='{}';
  v_action text;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode='28000';
  end if;

  if tg_op='INSERT' then
    v_action:='created';
    for v_key in select key from jsonb_each(v_new) loop
      if v_key not in ('id','workspace_id','event_id','created_by','updated_by','created_at','updated_at') then
        v_changed:=array_append(v_changed,v_key);
      end if;
    end loop;
  else
    v_old:=to_jsonb(old);
    if old.archived_at is null and new.archived_at is not null then
      v_action:='archived';
    elsif old.archived_at is not null and new.archived_at is null then
      v_action:='restored';
    else
      v_action:='updated';
    end if;

    for v_key in select key from jsonb_each(v_new) loop
      if v_key not in ('id','workspace_id','event_id','created_by','updated_by','created_at','updated_at','archived_by')
        and v_old->v_key is distinct from v_new->v_key then
        v_changed:=array_append(v_changed,v_key);
      end if;
    end loop;
  end if;

  if cardinality(v_changed)>0 then
    insert into public.event_schedule_item_audit
      (workspace_id,event_id,schedule_item_id,actor_id,action,changed_fields)
    values
      (new.workspace_id,new.event_id,new.id,auth.uid(),v_action,v_changed);
  end if;

  return new;
end;
$function$;
revoke all on function private.log_event_schedule_item_audit() from public,anon,authenticated;

create trigger event_schedule_items_audit_after_write
after insert or update on public.event_schedule_items
for each row execute function private.log_event_schedule_item_audit();

create or replace function private.unassign_removed_workspace_member_schedule_items()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
begin
  update public.event_schedule_items
  set assigned_to=null
  where workspace_id=old.workspace_id
    and assigned_to=old.user_id;
  return old;
end;
$function$;
revoke all on function private.unassign_removed_workspace_member_schedule_items() from public,anon,authenticated;

create trigger workspace_member_removed_unassign_schedule_items
after delete on public.workspace_members
for each row execute function private.unassign_removed_workspace_member_schedule_items();

-- Move the checklist team lookup behind the non-exposed private schema.
-- The public RPC becomes SECURITY INVOKER; the private helper checks identity and role explicitly.
create or replace function private.list_event_planning_assignees_impl(p_event_id uuid)
returns table(user_id uuid,display_name text,role text)
language plpgsql
stable
security definer
set search_path=''
as $function$
declare
  v_workspace_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;

  select e.workspace_id into v_workspace_id
  from public.events e
  where e.id=p_event_id and e.archived_at is null;

  if v_workspace_id is null then
    raise exception 'This event is unavailable' using errcode='P0002';
  end if;

  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=v_workspace_id
      and wm.user_id=auth.uid()
      and wm.role in ('owner','admin','planner','editor')
  ) then
    raise exception 'Editable workspace membership is required' using errcode='42501';
  end if;

  return query
    select wm.user_id,
      coalesce(nullif(btrim(p.display_name),''),'Workspace member'),
      wm.role
    from public.workspace_members wm
    left join public.profiles p on p.user_id=wm.user_id
    where wm.workspace_id=v_workspace_id
    order by case wm.role
      when 'owner' then 1 when 'admin' then 2 when 'planner' then 3
      when 'editor' then 4 else 5 end,
      coalesce(p.display_name,'');
end;
$function$;
revoke all on function private.list_event_planning_assignees_impl(uuid) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.list_event_planning_assignees_impl(uuid) to authenticated;

drop function public.list_event_planning_assignees(uuid);
create function public.list_event_planning_assignees(p_event_id uuid)
returns table(user_id uuid,display_name text,role text)
language sql
stable
security invoker
set search_path=''
as $function$
  select * from private.list_event_planning_assignees_impl(p_event_id);
$function$;
revoke all on function public.list_event_planning_assignees(uuid) from public,anon;
grant execute on function public.list_event_planning_assignees(uuid) to authenticated;
