-- Keep version RPCs SECURITY INVOKER; authorization is enforced by RLS.
drop policy if exists event_seating_versions_insert_editors on public.event_seating_versions;
create policy event_seating_versions_insert_editors on public.event_seating_versions for insert to authenticated with check (
 created_by=(select auth.uid()) and exists(select 1 from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id where e.id=event_seating_versions.event_id and e.workspace_id=event_seating_versions.workspace_id and e.archived_at is null and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
);
drop policy if exists event_seating_versions_delete_editors on public.event_seating_versions;
create policy event_seating_versions_delete_editors on public.event_seating_versions for delete to authenticated using (
 exists(select 1 from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id where e.id=event_seating_versions.event_id and e.workspace_id=event_seating_versions.workspace_id and e.archived_at is null and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
);
grant insert,delete on public.event_seating_versions to authenticated;
drop policy if exists event_seating_charts_delete_editors on public.event_seating_charts;
create policy event_seating_charts_delete_editors on public.event_seating_charts for delete to authenticated using (
 exists(select 1 from public.workspace_members wm where wm.workspace_id=event_seating_charts.workspace_id and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
 and exists(select 1 from public.events e where e.id=event_seating_charts.event_id and e.workspace_id=event_seating_charts.workspace_id and e.archived_at is null)
);
grant delete on public.event_seating_charts to authenticated;
alter function public.create_event_seating_version(uuid,text) security invoker;
alter function public.restore_event_seating_version(uuid,uuid) security invoker;
alter function public.delete_event_seating_version(uuid,uuid) security invoker;
