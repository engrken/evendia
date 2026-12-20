-- Event-scoped organizer planning checklist with member assignments and immutable change history.
create table public.event_planning_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  category text not null default 'other' check (category in ('venue','catering','attire','guest','ceremony','reception','travel','vendor','other')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'todo' check (status in ('todo','in_progress','done','blocked')),
  due_date date,
  assigned_to uuid,
  sort_order integer not null default 0 check (sort_order between -100000 and 100000),
  completed_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  archived_by uuid references auth.users(id) on delete set null,
  constraint event_planning_tasks_id_event_workspace_unique unique (id,event_id,workspace_id)
);
create index event_planning_tasks_workspace_event_due_idx on public.event_planning_tasks(workspace_id,event_id,archived_at,due_date,sort_order);
create index event_planning_tasks_workspace_assignee_due_idx on public.event_planning_tasks(workspace_id,assigned_to,due_date) where assigned_to is not null and archived_at is null;

create table public.event_planning_task_audit (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  task_id uuid not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('created','updated','archived','restored')),
  changed_fields text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint event_planning_task_audit_task_fk foreign key (task_id,event_id,workspace_id)
    references public.event_planning_tasks(id,event_id,workspace_id) on delete cascade
);
create index event_planning_task_audit_event_created_idx on public.event_planning_task_audit(event_id,created_at desc);

alter table public.event_planning_tasks enable row level security;
alter table public.event_planning_task_audit enable row level security;

create policy event_planning_tasks_select_members on public.event_planning_tasks for select to authenticated
using (
  exists (select 1 from public.workspace_members wm where wm.workspace_id=event_planning_tasks.workspace_id and wm.user_id=(select auth.uid()))
  and exists (select 1 from public.events e where e.id=event_planning_tasks.event_id and e.workspace_id=event_planning_tasks.workspace_id)
);
create policy event_planning_tasks_insert_editors on public.event_planning_tasks for insert to authenticated
with check (
  exists (select 1 from public.workspace_members wm where wm.workspace_id=event_planning_tasks.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin','planner','editor'))
  and exists (select 1 from public.events e where e.id=event_planning_tasks.event_id and e.workspace_id=event_planning_tasks.workspace_id and e.archived_at is null)
);
create policy event_planning_tasks_update_editors on public.event_planning_tasks for update to authenticated
using (
  exists (select 1 from public.workspace_members wm where wm.workspace_id=event_planning_tasks.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin','planner','editor'))
  and exists (select 1 from public.events e where e.id=event_planning_tasks.event_id and e.workspace_id=event_planning_tasks.workspace_id and e.archived_at is null)
)
with check (
  exists (select 1 from public.workspace_members wm where wm.workspace_id=event_planning_tasks.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin','planner','editor'))
  and exists (select 1 from public.events e where e.id=event_planning_tasks.event_id and e.workspace_id=event_planning_tasks.workspace_id and e.archived_at is null)
);
create policy event_planning_task_audit_select_editors on public.event_planning_task_audit for select to authenticated
using (exists (select 1 from public.workspace_members wm where wm.workspace_id=event_planning_task_audit.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin','planner','editor')));

revoke all on public.event_planning_tasks,public.event_planning_task_audit from public,anon;
grant select,insert,update on public.event_planning_tasks to authenticated;
grant select on public.event_planning_task_audit to authenticated;

create or replace function private.enforce_event_planning_task_write()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if auth.uid() is null then raise exception 'Authenticated organizer required' using errcode='28000'; end if;
  if not exists (
    select 1 from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id
    where e.id=new.event_id and e.workspace_id=new.workspace_id and e.archived_at is null
      and wm.user_id=auth.uid() and wm.role in ('owner','admin','planner','editor')
  ) then raise exception 'Event planning access is required' using errcode='42501'; end if;
  if new.assigned_to is not null and not exists (
    select 1 from public.workspace_members wm where wm.workspace_id=new.workspace_id and wm.user_id=new.assigned_to
  ) then raise exception 'Tasks can only be assigned to active members of this workspace' using errcode='23503'; end if;
  if tg_op='INSERT' then
    new.created_by:=auth.uid(); new.updated_by:=auth.uid(); new.created_at:=now(); new.updated_at:=now();
    if new.status='done' then new.completed_at:=now(); else new.completed_at:=null; end if;
    new.archived_at:=null; new.archived_by:=null;
  else
    if new.id is distinct from old.id or new.workspace_id is distinct from old.workspace_id
      or new.event_id is distinct from old.event_id or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Task ownership and identity cannot be reassigned' using errcode='42501';
    end if;
    new.updated_by:=auth.uid(); new.updated_at:=now();
    if new.status='done' then
      if old.status is distinct from 'done' then new.completed_at:=now(); end if;
    else new.completed_at:=null; end if;
    if new.archived_at is null then new.archived_by:=null;
    elsif old.archived_at is distinct from new.archived_at then new.archived_by:=auth.uid();
    else new.archived_by:=old.archived_by; end if;
  end if;
  return new;
end;
$function$;
revoke all on function private.enforce_event_planning_task_write() from public,anon,authenticated;
create trigger event_planning_tasks_write_guard before insert or update on public.event_planning_tasks for each row execute function private.enforce_event_planning_task_write();

create or replace function private.log_event_planning_task_audit()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_old jsonb:='{}'::jsonb; v_new jsonb:=to_jsonb(new); v_key text; v_changed text[]:='{}'; v_action text;
begin
  if auth.uid() is null then raise exception 'Authenticated organizer required' using errcode='28000'; end if;
  if tg_op='INSERT' then
    v_action:='created';
    for v_key in select key from jsonb_each(v_new) loop
      if v_key not in ('id','workspace_id','event_id','created_by','updated_by','created_at','updated_at') then v_changed:=array_append(v_changed,v_key); end if;
    end loop;
  else
    v_old:=to_jsonb(old);
    if old.archived_at is null and new.archived_at is not null then v_action:='archived';
    elsif old.archived_at is not null and new.archived_at is null then v_action:='restored';
    else v_action:='updated'; end if;
    for v_key in select key from jsonb_each(v_new) loop
      if v_key not in ('id','workspace_id','event_id','created_by','updated_by','created_at','updated_at','archived_by')
        and v_old->v_key is distinct from v_new->v_key then v_changed:=array_append(v_changed,v_key); end if;
    end loop;
  end if;
  if cardinality(v_changed)>0 then
    insert into public.event_planning_task_audit(workspace_id,event_id,task_id,actor_id,action,changed_fields)
    values(new.workspace_id,new.event_id,new.id,auth.uid(),v_action,v_changed);
  end if;
  return new;
end;
$function$;
revoke all on function private.log_event_planning_task_audit() from public,anon,authenticated;
create trigger event_planning_tasks_audit_after_write after insert or update on public.event_planning_tasks for each row execute function private.log_event_planning_task_audit();

create or replace function public.list_event_planning_assignees(p_event_id uuid)
returns table(user_id uuid,display_name text,role text)
language plpgsql stable security definer set search_path=''
as $function$
declare v_workspace_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select e.workspace_id into v_workspace_id from public.events e where e.id=p_event_id and e.archived_at is null;
  if v_workspace_id is null then raise exception 'This event is unavailable' using errcode='P0002'; end if;
  if not exists (select 1 from public.workspace_members wm where wm.workspace_id=v_workspace_id and wm.user_id=auth.uid() and wm.role in ('owner','admin','planner','editor')) then
    raise exception 'Editable workspace membership is required' using errcode='42501';
  end if;
  return query select wm.user_id,coalesce(nullif(btrim(p.display_name),''),'Workspace member'),wm.role
  from public.workspace_members wm left join public.profiles p on p.user_id=wm.user_id
  where wm.workspace_id=v_workspace_id
  order by case wm.role when 'owner' then 1 when 'admin' then 2 when 'planner' then 3 when 'editor' then 4 else 5 end,coalesce(p.display_name,'');
end;
$function$;
revoke all on function public.list_event_planning_assignees(uuid) from public,anon;
grant execute on function public.list_event_planning_assignees(uuid) to authenticated;
