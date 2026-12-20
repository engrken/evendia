create index if not exists event_seating_change_batches_workspace_idx
  on public.event_seating_change_batches(workspace_id);
create index if not exists event_seating_change_batches_actor_idx
  on public.event_seating_change_batches(actor_id);
create index if not exists event_seating_change_log_batch_fk_idx
  on public.event_seating_change_log(batch_id,event_id,workspace_id);

create or replace function private.undo_event_seating_change_internal(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_batch public.event_seating_change_batches%rowtype;
  v_change record;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;

  select e.workspace_id into v_workspace_id
  from public.events e
  join public.workspace_members wm on wm.workspace_id = e.workspace_id
  where e.id = p_event_id
    and e.archived_at is null
    and wm.user_id = auth.uid()
    and wm.role in ('owner','admin','planner','editor')
  for update of e;

  if v_workspace_id is null then
    raise exception 'Seating history access denied' using errcode = '42501';
  end if;

  select * into v_batch
  from public.event_seating_change_batches b
  where b.event_id = p_event_id
    and b.workspace_id = v_workspace_id
    and b.undone_at is null
    and b.discarded_at is null
  order by b.applied_at desc, b.id desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object('changed', false, 'message', 'There is no seating change to undo.');
  end if;

  perform pg_catalog.set_config('evendia.seating_history_suspended', 'on', true);

  for v_change in
    select c.id
    from public.event_seating_change_log c
    where c.batch_id = v_batch.id
    order by c.id desc
  loop
    perform private.apply_event_seating_history_change(p_event_id, v_change.id, 'undo');
  end loop;

  update public.event_seating_change_batches
    set undone_at = now()
  where id = v_batch.id;

  return jsonb_build_object(
    'changed', true,
    'summary', v_batch.summary,
    'change_count', v_batch.change_count
  );
end;
$$;

create or replace function private.redo_event_seating_change_internal(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_batch public.event_seating_change_batches%rowtype;
  v_change record;
begin
  if auth.uid() is null then
    raise exception 'Authenticated organizer required' using errcode = '28000';
  end if;

  select e.workspace_id into v_workspace_id
  from public.events e
  join public.workspace_members wm on wm.workspace_id = e.workspace_id
  where e.id = p_event_id
    and e.archived_at is null
    and wm.user_id = auth.uid()
    and wm.role in ('owner','admin','planner','editor')
  for update of e;

  if v_workspace_id is null then
    raise exception 'Seating history access denied' using errcode = '42501';
  end if;

  select * into v_batch
  from public.event_seating_change_batches b
  where b.event_id = p_event_id
    and b.workspace_id = v_workspace_id
    and b.undone_at is not null
    and b.discarded_at is null
  order by b.undone_at desc, b.created_at desc, b.id desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object('changed', false, 'message', 'There is no seating change to redo.');
  end if;

  perform pg_catalog.set_config('evendia.seating_history_suspended', 'on', true);

  for v_change in
    select c.id
    from public.event_seating_change_log c
    where c.batch_id = v_batch.id
    order by c.id
  loop
    perform private.apply_event_seating_history_change(p_event_id, v_change.id, 'redo');
  end loop;

  update public.event_seating_change_batches
    set undone_at = null, applied_at = now()
  where id = v_batch.id;

  return jsonb_build_object(
    'changed', true,
    'summary', v_batch.summary,
    'change_count', v_batch.change_count
  );
end;
$$;

revoke all on function private.undo_event_seating_change_internal(uuid) from public,anon,authenticated;
revoke all on function private.redo_event_seating_change_internal(uuid) from public,anon,authenticated;
grant execute on function private.undo_event_seating_change_internal(uuid) to authenticated;
grant execute on function private.redo_event_seating_change_internal(uuid) to authenticated;

create or replace function public.undo_event_seating_change(p_event_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.undo_event_seating_change_internal(p_event_id);
$$;

create or replace function public.redo_event_seating_change(p_event_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.redo_event_seating_change_internal(p_event_id);
$$;

revoke all on function public.undo_event_seating_change(uuid) from public,anon;
revoke all on function public.redo_event_seating_change(uuid) from public,anon;
grant execute on function public.undo_event_seating_change(uuid) to authenticated;
grant execute on function public.redo_event_seating_change(uuid) to authenticated;
