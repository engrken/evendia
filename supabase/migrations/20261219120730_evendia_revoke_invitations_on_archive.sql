create or replace function private.revoke_event_invitations_on_archive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'event_guests' then
    if old.archived_at is null and new.archived_at is not null then
      update public.event_invitations
      set revoked_at = now()
      where guest_id = new.id and revoked_at is null;
    end if;
  elsif tg_table_name = 'events' then
    if old.archived_at is null and new.archived_at is not null then
      update public.event_invitations
      set revoked_at = now()
      where event_id = new.id and revoked_at is null;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.revoke_event_invitations_on_archive() from public, anon, authenticated;

create trigger event_guests_revoke_invitations_on_archive
after update of archived_at on public.event_guests
for each row execute function private.revoke_event_invitations_on_archive();

create trigger events_revoke_invitations_on_archive
after update of archived_at on public.events
for each row execute function private.revoke_event_invitations_on_archive();
