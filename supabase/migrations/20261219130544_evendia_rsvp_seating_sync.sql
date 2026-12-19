create or replace function private.sync_event_seating_on_rsvp_change()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
  v_assignment_id uuid;
  v_table_id uuid;
  v_seat_number integer;
  v_capacity integer;
  v_conflict boolean:=false;
begin
  select a.id,a.table_id,a.seat_number,t.capacity
    into v_assignment_id,v_table_id,v_seat_number,v_capacity
  from public.event_seating_assignments a
  join public.event_seating_tables t
    on t.id=a.table_id and t.event_id=a.event_id and t.workspace_id=a.workspace_id
  where a.guest_id=new.guest_id
    and a.event_id=new.event_id
    and a.workspace_id=new.workspace_id
  for update of a,t;

  if v_assignment_id is null then
    return new;
  end if;

  if new.response='declined' then
    delete from public.event_seating_assignments
    where id=v_assignment_id;
    return new;
  end if;

  if new.response='attending' and new.plus_one_attending then
    if v_seat_number is null or v_seat_number>=v_capacity then
      v_conflict:=true;
    else
      select exists (
        select 1
        from public.event_seating_assignments a
        left join public.event_guest_rsvps r
          on r.guest_id=a.guest_id and r.event_id=a.event_id and r.workspace_id=a.workspace_id
        where a.table_id=v_table_id
          and a.id<>v_assignment_id
          and a.seat_number is not null
          and int4range(
            a.seat_number,
            a.seat_number+1+case when coalesce(r.plus_one_attending,false) then 1 else 0 end,
            '[)'
          ) && int4range(v_seat_number,v_seat_number+2,'[)')
      ) into v_conflict;
    end if;
  end if;

  if v_conflict then
    delete from public.event_seating_assignments
    where id=v_assignment_id;
  end if;

  return new;
end;
$$;

revoke all on function private.sync_event_seating_on_rsvp_change() from public,anon,authenticated;

drop trigger if exists event_guest_rsvps_sync_seating on public.event_guest_rsvps;
create trigger event_guest_rsvps_sync_seating
after insert or update of response,plus_one_attending
on public.event_guest_rsvps
for each row execute function private.sync_event_seating_on_rsvp_change();
