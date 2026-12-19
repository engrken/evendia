-- Private, event-scoped named snapshots of seating configuration only.
create table public.event_seating_versions (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 name text not null check(char_length(btrim(name)) between 1 and 80),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and jsonb_typeof(snapshot->'charts')='array' and jsonb_typeof(snapshot->'tables')='array' and jsonb_typeof(snapshot->'assignments')='array'),
 chart_count integer not null default 0 check(chart_count>=0),
 table_count integer not null default 0 check(table_count>=0),
 assignment_count integer not null default 0 check(assignment_count>=0),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
create index event_seating_versions_event_created_idx on public.event_seating_versions(event_id,created_at desc);
alter table public.event_seating_versions enable row level security;
revoke all on public.event_seating_versions from public,anon,authenticated;
grant select on public.event_seating_versions to authenticated;
create policy event_seating_versions_select_editors on public.event_seating_versions for select to authenticated using (
 exists(select 1 from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id
 where e.id=event_seating_versions.event_id and e.workspace_id=event_seating_versions.workspace_id
 and e.archived_at is null and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
);
create or replace function private.capture_event_seating_snapshot(p_event_id uuid,p_workspace_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('format_version',1,
 'charts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'width_m',c.width_m,'height_m',c.height_m) order by c.created_at,c.id) from public.event_seating_charts c where c.event_id=p_event_id and c.workspace_id=p_workspace_id),'[]'::jsonb),
 'tables',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'chart_id',t.chart_id,'name',t.name,'shape',t.shape,'capacity',t.capacity,'position_x',t.position_x,'position_y',t.position_y) order by t.created_at,t.id) from public.event_seating_tables t where t.event_id=p_event_id and t.workspace_id=p_workspace_id),'[]'::jsonb),
 'assignments',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'guest_id',a.guest_id,'table_id',a.table_id,'seat_number',a.seat_number) order by a.table_id,a.seat_number nulls last,a.id) from public.event_seating_assignments a where a.event_id=p_event_id and a.workspace_id=p_workspace_id),'[]'::jsonb));
$$;
revoke all on function private.capture_event_seating_snapshot(uuid,uuid) from public,anon,authenticated;

create or replace function public.create_event_seating_version(p_event_id uuid,p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_workspace_id uuid;v_snapshot jsonb;v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authenticated organizer required' using errcode='28000';end if;
 select e.workspace_id into v_workspace_id from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id
 where e.id=p_event_id and e.archived_at is null and wm.user_id=auth.uid() and wm.role in('owner','admin','planner','editor') for update of e;
 if v_workspace_id is null then raise exception 'Seating version access denied' using errcode='42501';end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then raise exception 'Version name must be between 1 and 80 characters' using errcode='22023';end if;
 if (select count(*) from public.event_seating_versions v where v.event_id=p_event_id and v.workspace_id=v_workspace_id)>=50 then raise exception 'This event has reached 50 saved seating versions. Delete an older version first.' using errcode='54000';end if;
 v_snapshot:=private.capture_event_seating_snapshot(p_event_id,v_workspace_id);
 insert into public.event_seating_versions(workspace_id,event_id,name,snapshot,chart_count,table_count,assignment_count,created_by)
 values(v_workspace_id,p_event_id,btrim(p_name),v_snapshot,jsonb_array_length(v_snapshot->'charts'),jsonb_array_length(v_snapshot->'tables'),jsonb_array_length(v_snapshot->'assignments'),auth.uid()) returning id into v_id;
 return v_id;
end;$$;
revoke all on function public.create_event_seating_version(uuid,text) from public,anon;
grant execute on function public.create_event_seating_version(uuid,text) to authenticated;

create or replace function public.restore_event_seating_version(p_event_id uuid,p_version_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_workspace_id uuid;v_version public.event_seating_versions%rowtype;v_now jsonb;v_backup_id uuid;v_charts integer;v_tables integer;v_assignments integer;
begin
 if auth.uid() is null then raise exception 'Authenticated organizer required' using errcode='28000';end if;
 select e.workspace_id into v_workspace_id from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id
 where e.id=p_event_id and e.archived_at is null and wm.user_id=auth.uid() and wm.role in('owner','admin','planner','editor') for update of e;
 if v_workspace_id is null then raise exception 'Seating version access denied' using errcode='42501';end if;
 select * into v_version from public.event_seating_versions v where v.id=p_version_id and v.event_id=p_event_id and v.workspace_id=v_workspace_id for update;
 if not found then raise exception 'The saved seating version is unavailable' using errcode='23503';end if;
 if (select count(*) from public.event_seating_versions v where v.event_id=p_event_id and v.workspace_id=v_workspace_id)>=50 then raise exception 'This event has reached 50 saved seating versions. Delete an older version before restoring.' using errcode='54000';end if;
 if jsonb_typeof(v_version.snapshot->'charts')<>'array' or jsonb_typeof(v_version.snapshot->'tables')<>'array' or jsonb_typeof(v_version.snapshot->'assignments')<>'array' then raise exception 'This saved seating version is invalid' using errcode='22023';end if;
 if exists(select 1 from jsonb_to_recordset(v_version.snapshot->'tables') t(id uuid,chart_id uuid,name text,shape text,capacity integer,position_x numeric,position_y numeric)
 where not exists(select 1 from jsonb_to_recordset(v_version.snapshot->'charts') c(id uuid,name text,width_m numeric,height_m numeric) where c.id=t.chart_id)) then raise exception 'This saved version contains a table whose room is missing' using errcode='23503';end if;
 if exists(select 1 from jsonb_to_recordset(v_version.snapshot->'assignments') a(id uuid,guest_id uuid,table_id uuid,seat_number integer)
 where not exists(select 1 from jsonb_to_recordset(v_version.snapshot->'tables') t(id uuid,chart_id uuid,name text,shape text,capacity integer,position_x numeric,position_y numeric) where t.id=a.table_id)
 or not exists(select 1 from public.event_guests g where g.id=a.guest_id and g.event_id=p_event_id and g.workspace_id=v_workspace_id and g.archived_at is null)
 or exists(select 1 from public.event_guest_rsvps r where r.guest_id=a.guest_id and r.event_id=p_event_id and r.workspace_id=v_workspace_id and r.response='declined')) then raise exception 'The saved version references a guest or table that is no longer eligible' using errcode='23514';end if;
 v_now:=private.capture_event_seating_snapshot(p_event_id,v_workspace_id);
 v_charts:=jsonb_array_length(v_now->'charts');v_tables:=jsonb_array_length(v_now->'tables');v_assignments:=jsonb_array_length(v_now->'assignments');
 if v_charts+v_tables+v_assignments>0 then
 insert into public.event_seating_versions(workspace_id,event_id,name,snapshot,chart_count,table_count,assignment_count,created_by)
 values(v_workspace_id,p_event_id,left('Before restore — '||v_version.name,80),v_now,v_charts,v_tables,v_assignments,auth.uid()) returning id into v_backup_id;
 end if;
 delete from public.event_seating_assignments where event_id=p_event_id and workspace_id=v_workspace_id;
 delete from public.event_seating_tables t where t.event_id=p_event_id and t.workspace_id=v_workspace_id and not exists(select 1 from jsonb_to_recordset(v_version.snapshot->'tables') s(id uuid) where s.id=t.id);
 delete from public.event_seating_charts c where c.event_id=p_event_id and c.workspace_id=v_workspace_id and not exists(select 1 from jsonb_to_recordset(v_version.snapshot->'charts') s(id uuid) where s.id=c.id);
 insert into public.event_seating_charts(id,workspace_id,event_id,name,width_m,height_m,created_by,updated_by)
 select s.id,v_workspace_id,p_event_id,s.name,s.width_m,s.height_m,auth.uid(),auth.uid() from jsonb_to_recordset(v_version.snapshot->'charts') s(id uuid,name text,width_m numeric,height_m numeric)
 on conflict(id) do update set name=excluded.name,width_m=excluded.width_m,height_m=excluded.height_m,updated_by=auth.uid(),updated_at=now();
 insert into public.event_seating_tables(id,workspace_id,event_id,chart_id,name,shape,capacity,position_x,position_y,created_by,updated_by)
 select s.id,v_workspace_id,p_event_id,s.chart_id,s.name,s.shape,s.capacity,s.position_x,s.position_y,auth.uid(),auth.uid() from jsonb_to_recordset(v_version.snapshot->'tables') s(id uuid,chart_id uuid,name text,shape text,capacity integer,position_x numeric,position_y numeric)
 on conflict(id) do update set name=excluded.name,shape=excluded.shape,capacity=excluded.capacity,position_x=excluded.position_x,position_y=excluded.position_y,updated_by=auth.uid(),updated_at=now();
 insert into public.event_seating_assignments(id,workspace_id,event_id,guest_id,table_id,seat_number,created_by,updated_by)
 select s.id,v_workspace_id,p_event_id,s.guest_id,s.table_id,s.seat_number,auth.uid(),auth.uid() from jsonb_to_recordset(v_version.snapshot->'assignments') s(id uuid,guest_id uuid,table_id uuid,seat_number integer) order by s.table_id,s.seat_number nulls last,s.id;
 return jsonb_build_object('restored_version_id',v_version.id,'backup_version_id',v_backup_id,'charts_restored',v_charts,'tables_restored',v_tables,'assignments_restored',v_assignments);
end;$$;
revoke all on function public.restore_event_seating_version(uuid,uuid) from public,anon;
grant execute on function public.restore_event_seating_version(uuid,uuid) to authenticated;

create or replace function public.delete_event_seating_version(p_event_id uuid,p_version_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_workspace_id uuid;v_deleted integer;
begin
 if auth.uid() is null then raise exception 'Authenticated organizer required' using errcode='28000';end if;
 select e.workspace_id into v_workspace_id from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id
 where e.id=p_event_id and e.archived_at is null and wm.user_id=auth.uid() and wm.role in('owner','admin','planner','editor');
 if v_workspace_id is null then raise exception 'Seating version access denied' using errcode='42501';end if;
 delete from public.event_seating_versions v where v.id=p_version_id and v.event_id=p_event_id and v.workspace_id=v_workspace_id;
 get diagnostics v_deleted=row_count;return v_deleted=1;
end;$$;
revoke all on function public.delete_event_seating_version(uuid,uuid) from public,anon;
grant execute on function public.delete_event_seating_version(uuid,uuid) to authenticated;
