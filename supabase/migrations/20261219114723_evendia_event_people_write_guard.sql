revoke all on sequence public.event_guest_audit_id_seq from public, anon, authenticated;

create or replace function private.enforce_event_people_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.updated_by := auth.uid();
    new.created_at := now();
    new.updated_at := now();
  else
    if new.workspace_id is distinct from old.workspace_id
      or new.event_id is distinct from old.event_id
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Event guest and household ownership cannot be reassigned' using errcode = '42501';
    end if;
    new.updated_by := auth.uid();
    new.updated_at := now();
  end if;

  return new;
end;
$$;
revoke all on function private.enforce_event_people_write() from public, anon, authenticated;

create trigger event_guests_write_guard
before insert or update on public.event_guests
for each row execute function private.enforce_event_people_write();

create trigger event_households_write_guard
before insert or update on public.event_households
for each row execute function private.enforce_event_people_write();
