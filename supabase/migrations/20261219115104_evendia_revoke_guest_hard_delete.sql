revoke delete on table public.event_households, public.event_guests from authenticated;
revoke all on table public.event_guest_audit from public, anon, authenticated;
grant select on table public.event_guest_audit to authenticated;
