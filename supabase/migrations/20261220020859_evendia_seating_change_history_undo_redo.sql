create table public.event_seating_change_batches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  transaction_id bigint not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  summary text not null check (char_length(summary) between 1 and 100),
  change_count integer not null default 0 check (change_count >= 0),
  created_at timestamptz not null default now(),
  applied_at timestamptz not null default now(),
  undone_at timestamptz,
  discarded_at timestamptz,
  constraint event_seating_change_batches_event_transaction_unique unique (event_id, transaction_id),
  constraint event_seating_change_batches_id_event_workspace_unique unique (id, event_id, workspace_id),
  constraint event_seating_change_batches_state_check check (
    (undone_at is null or discarded_at is null)
  )
);

create index event_seating_change_batches_event_applied_idx
  on public.event_seating_change_batches(event_id, applied_at desc, id desc);
create index event_seating_change_batches_event_undo_idx
  on public.event_seating_change_batches(event_id, undone_at desc)
  where undone_at is not null and discarded_at is null;

create table public.event_seating_change_log (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  event_id uuid not null,
  batch_id uuid not null,
  table_name text not null check (table_name in (
    'event_seating_charts',
    'event_seating_tables',
    'event_seating_assignments'
  )),
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now(),
  constraint event_seating_change_log_batch_fk
    foreign key (batch_id, event_id, workspace_id)
    references public.event_seating_change_batches(id, event_id, workspace_id)
    on delete cascade,
  constraint event_seating_change_log_payload_check check (
    (operation = 'INSERT' and old_data is null and new_data is not null)
    or (operation = 'UPDATE' and old_data is not null and new_data is not null)
    or (operation = 'DELETE' and old_data is not null and new_data is null)
  )
);

create index event_seating_change_log_batch_order_idx
  on public.event_seating_change_log(batch_id, id);
create index event_seating_change_log_event_created_idx
  on public.event_seating_change_log(event_id, created_at desc);

alter table public.event_seating_change_batches enable row level security;
alter table public.event_seating_change_log enable row level security;

revoke all on public.event_seating_change_batches, public.event_seating_change_log
  from public, anon, authenticated;
grant select on public.event_seating_change_batches, public.event_seating_change_log
  to authenticated;

create policy event_seating_change_batches_select_editors
on public.event_seating_change_batches for select to authenticated
using (
  exists (
    select 1
    from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id = event_seating_change_batches.event_id
      and e.workspace_id = event_seating_change_batches.workspace_id
      and e.archived_at is null
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

create policy event_seating_change_log_select_editors
on public.event_seating_change_log for select to authenticated
using (
  exists (
    select 1
    from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id = event_seating_change_log.event_id
      and e.workspace_id = event_seating_change_log.workspace_id
      and e.archived_at is null
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

create or replace function private.capture_event_seating_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_old jsonb;
  v_new jsonb;
  v_event_id uuid;
  v_workspace_id uuid;
  v_actor_id uuid;
  v_summary text;
  v_batch_id uuid;
begin
  if current_setting('evendia.seating_history_suspended', true) = 'on' then
    return null;
  end if;

  v_actor_id := auth.uid();
  if v_actor_id is null then
    return null;
  end if;

  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    v_old := v_row;
    v_new := null;
  elsif tg_op = 'INSERT' then
    v_row := to_jsonb(new);
    v_old := null;
    v_new := v_row;
  else
    v_row := to_jsonb(new);
    v_old := to_jsonb(old);
    v_new := v_row;
  end if;

  v_event_id := (v_row ->> 'event_id')::uuid;
  v_workspace_id := (v_row ->> 'workspace_id')::uuid;

  if not exists (
    select 1
    from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id = v_event_id
      and e.workspace_id = v_workspace_id
      and e.archived_at is null
      and wm.user_id = v_actor_id
      and wm.role in ('owner','admin','planner','editor')
  ) then
    return null;
  end if;

  v_summary := case
    when tg_table_name = 'event_seating_charts' and tg_op = 'INSERT' then 'Room added'
    when tg_table_name = 'event_seating_charts' and tg_op = 'DELETE' then 'Room removed'
    when tg_table_name = 'event_seating_charts' then 'Room details changed'
    when tg_table_name = 'event_seating_tables' and tg_op = 'INSERT' then 'Table added'
    when tg_table_name = 'event_seating_tables' and tg_op = 'DELETE' then 'Table removed'
    when tg_table_name = 'event_seating_tables' and old.position_x is distinct from new.position_x
      or tg_table_name = 'event_seating_tables' and old.position_y is distinct from new.position_y then 'Table moved'
    when tg_table_name = 'event_seating_tables' then 'Table details changed'
    when tg_table_name = 'event_seating_assignments' and tg_op = 'INSERT' then 'Guest seated'
    when tg_table_name = 'event_seating_assignments' and tg_op = 'DELETE' then 'Guest removed from seating'
    else 'Guest seating changed'
  end;

  update public.event_seating_change_batches
    set discarded_at = now()
  where event_id = v_event_id
    and workspace_id = v_workspace_id
    and undone_at is not null
    and discarded_at is null;

  insert into public.event_seating_change_batches (
    workspace_id, event_id, transaction_id, actor_id, summary, change_count
  )
  values (
    v_workspace_id, v_event_id, txid_current(), v_actor_id, v_summary, 1
  )
  on conflict (event_id, transaction_id)
  do update set change_count = public.event_seating_change_batches.change_count + 1
  returning id into v_batch_id;

  insert into public.event_seating_change_log (
    workspace_id, event_id, batch_id, table_name, operation, old_data, new_data
  )
  values (
    v_workspace_id, v_event_id, v_batch_id, tg_table_name, tg_op, v_old, v_new
  );

  delete from public.event_seating_change_batches b
  where b.event_id = v_event_id
    and b.id in (
      select old_batch.id
      from public.event_seating_change_batches old_batch
      where old_batch.event_id = v_event_id
      order by old_batch.applied_at desc, old_batch.id desc
      offset 500
    );

  return null;
end;
$$;

revoke all on function private.capture_event_seating_history() from public, anon, authenticated;

create trigger event_seating_charts_history
after insert or update or delete on public.event_seating_charts
for each row execute function private.capture_event_seating_history();

create trigger event_seating_tables_history
after insert or update or delete on public.event_seating_tables
for each row execute function private.capture_event_seating_history();

create trigger event_seating_assignments_history
after insert or update or delete on public.event_seating_assignments
for each row execute function private.capture_event_seating_history();

create or replace function private.apply_event_seating_history_change(
  p_event_id uuid,
  p_change_id bigint,
  p_direction text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_change public.event_seating_change_log%rowtype;
  v_expected jsonb;
  v_target jsonb;
  v_current jsonb;
  v_id uuid;
  v_table_name text;
  v_rows integer;
begin
  if p_direction not in ('undo','redo') then
    raise exception 'Invalid seating history direction' using errcode = '22023';
  end if;

  select *
    into v_change
  from public.event_seating_change_log c
  where c.id = p_change_id
    and c.event_id = p_event_id;

  if not found then
    raise exception 'The seating history entry is unavailable' using errcode = '23503';
  end if;

  v_table_name := v_change.table_name;
  if v_table_name not in (
    'event_seating_charts',
    'event_seating_tables',
    'event_seating_assignments'
  ) then
    raise exception 'Unsupported seating history target' using errcode = '22023';
  end if;

  if p_direction = 'undo' then
    v_expected := v_change.new_data;
    v_target := v_change.old_data;
  else
    v_expected := v_change.old_data;
    v_target := v_change.new_data;
  end if;

  v_id := coalesce((v_expected ->> 'id')::uuid, (v_target ->> 'id')::uuid);
  if v_id is null then
    raise exception 'The seating history entry has no record identity' using errcode = '22023';
  end if;

  execute format(
    'select pg_catalog.to_jsonb(t) from public.%I t where t.id = $1 for update',
    v_table_name
  ) into v_current using v_id;

  if (v_change.operation = 'INSERT' and p_direction = 'redo')
     or (v_change.operation = 'DELETE' and p_direction = 'undo') then
    if v_current is not null then
      raise exception 'The seating plan has changed since this history entry. Refresh before retrying.'
        using errcode = '40001';
    end if;

    execute format(
      'insert into public.%I select (pg_catalog.jsonb_populate_record(null::public.%I, $1)).*',
      v_table_name, v_table_name
    ) using v_target;

  elsif (v_change.operation = 'INSERT' and p_direction = 'undo')
     or (v_change.operation = 'DELETE' and p_direction = 'redo') then
    if v_current is null
       or (v_current - 'created_by' - 'created_at' - 'updated_by' - 'updated_at')
          is distinct from
          (v_expected - 'created_by' - 'created_at' - 'updated_by' - 'updated_at') then
      raise exception 'The seating plan has changed since this history entry. Refresh before retrying.'
        using errcode = '40001';
    end if;

    execute format('delete from public.%I where id = $1', v_table_name) using v_id;
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then
      raise exception 'The seating record could not be removed during history replay'
        using errcode = '40001';
    end if;

  elsif v_change.operation = 'UPDATE' then
    if v_current is null
       or (v_current - 'created_by' - 'created_at' - 'updated_by' - 'updated_at')
          is distinct from
          (v_expected - 'created_by' - 'created_at' - 'updated_by' - 'updated_at') then
      raise exception 'The seating plan has changed since this history entry. Refresh before retrying.'
        using errcode = '40001';
    end if;

    if v_table_name = 'event_seating_charts' then
      execute '
        update public.event_seating_charts as target
        set name = source.name, width_m = source.width_m, height_m = source.height_m
        from pg_catalog.jsonb_populate_record(null::public.event_seating_charts, $1) as source
        where target.id = source.id
      ' using v_target;
    elsif v_table_name = 'event_seating_tables' then
      execute '
        update public.event_seating_tables as target
        set name = source.name, shape = source.shape, capacity = source.capacity,
            position_x = source.position_x, position_y = source.position_y
        from pg_catalog.jsonb_populate_record(null::public.event_seating_tables, $1) as source
        where target.id = source.id
      ' using v_target;
    else
      execute '
        update public.event_seating_assignments as target
        set table_id = source.table_id, seat_number = source.seat_number
        from pg_catalog.jsonb_populate_record(null::public.event_seating_assignments, $1) as source
        where target.id = source.id
      ' using v_target;
    end if;
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then
      raise exception 'The seating record could not be restored during history replay'
        using errcode = '40001';
    end if;
  else
    raise exception 'Unsupported seating history operation' using errcode = '22023';
  end if;
end;
$$;

revoke all on function private.apply_event_seating_history_change(uuid,bigint,text)
  from public, anon, authenticated;

create or replace function public.undo_event_seating_change(p_event_id uuid)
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

create or replace function public.redo_event_seating_change(p_event_id uuid)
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

revoke all on function public.undo_event_seating_change(uuid) from public, anon;
revoke all on function public.redo_event_seating_change(uuid) from public, anon;
grant execute on function public.undo_event_seating_change(uuid) to authenticated;
grant execute on function public.redo_event_seating_change(uuid) to authenticated;
