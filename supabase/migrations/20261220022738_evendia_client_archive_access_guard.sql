create or replace function private.is_active_event_client(p_event_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.event_client_members ecm
    join public.events e on e.id=ecm.event_id
    where ecm.event_id=p_event_id and ecm.user_id=(select auth.uid())
      and ecm.status='active' and e.archived_at is null
  );
$$;
revoke all on function private.is_active_event_client(uuid) from public, anon;
grant execute on function private.is_active_event_client(uuid) to authenticated;

drop policy if exists events_select_workspace_or_event_clients on public.events;
create policy events_select_workspace_or_event_clients on public.events
for select to authenticated
using (
  exists(select 1 from public.workspace_members wm
    where wm.workspace_id=events.workspace_id and wm.user_id=(select auth.uid()))
  or (select private.is_active_event_client(events.id))
);
