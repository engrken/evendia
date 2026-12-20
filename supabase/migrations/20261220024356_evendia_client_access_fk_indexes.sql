create index if not exists event_client_invites_created_by_idx on public.event_client_invites(created_by);
create index if not exists event_client_invites_accepted_by_idx on public.event_client_invites(accepted_by) where accepted_by is not null;
create index if not exists event_client_members_granted_by_idx on public.event_client_members(granted_by) where granted_by is not null;
create index if not exists event_client_members_revoked_by_idx on public.event_client_members(revoked_by) where revoked_by is not null;
