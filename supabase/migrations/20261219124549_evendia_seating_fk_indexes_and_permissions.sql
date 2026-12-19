create index event_seating_charts_workspace_idx
  on public.event_seating_charts(workspace_id);
create index event_seating_charts_created_by_idx
  on public.event_seating_charts(created_by);
create index event_seating_charts_updated_by_idx
  on public.event_seating_charts(updated_by);

create index event_seating_tables_chart_event_workspace_idx
  on public.event_seating_tables(chart_id,event_id,workspace_id);
create index event_seating_tables_created_by_idx
  on public.event_seating_tables(created_by);
create index event_seating_tables_updated_by_idx
  on public.event_seating_tables(updated_by);

create index event_seating_assignments_guest_event_workspace_idx
  on public.event_seating_assignments(guest_id,event_id,workspace_id);
create index event_seating_assignments_table_event_workspace_idx
  on public.event_seating_assignments(table_id,event_id,workspace_id);
create index event_seating_assignments_created_by_idx
  on public.event_seating_assignments(created_by);
create index event_seating_assignments_updated_by_idx
  on public.event_seating_assignments(updated_by);

revoke delete on public.event_seating_charts from authenticated;
