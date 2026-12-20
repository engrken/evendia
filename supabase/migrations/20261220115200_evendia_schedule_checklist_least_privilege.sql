-- Remove inherited Supabase default table grants and reapply only the intended browser privileges.
revoke all on public.event_schedule_items,public.event_schedule_item_audit
  from public,anon,authenticated;
grant select,insert,update on public.event_schedule_items to authenticated;
grant select on public.event_schedule_item_audit to authenticated;

revoke all on public.event_planning_tasks,public.event_planning_task_audit
  from public,anon,authenticated;
grant select,insert,update on public.event_planning_tasks to authenticated;
grant select on public.event_planning_task_audit to authenticated;
