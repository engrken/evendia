-- The helper remains in the non-exposed private schema and is callable only by authenticated organizers through the checked version RPCs.
grant execute on function private.capture_event_seating_snapshot(uuid,uuid) to authenticated;
