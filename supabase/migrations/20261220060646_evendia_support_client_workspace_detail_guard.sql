-- Do not reveal private workspace identifiers/names to event clients
-- through their support inbox. Assigned event details remain available.
create or replace function private.list_my_support_cases(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_cases jsonb;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select coalesce(jsonb_agg(q.payload order by q.updated_at desc),'[]'::jsonb) into v_cases
  from (
    select c.updated_at,jsonb_build_object(
      'id',c.id,
      'workspace_id',case when exists (
        select 1 from public.workspace_members wm where wm.workspace_id=c.workspace_id and wm.user_id=v_actor
      ) then c.workspace_id else null end,
      'workspace_name',case when exists (
        select 1 from public.workspace_members wm where wm.workspace_id=c.workspace_id and wm.user_id=v_actor
      ) then w.name else null end,
      'event_id',c.event_id,'event_title',e.title,'category',c.category,'subject',c.subject,
      'status',c.status,'priority',c.priority,'created_at',c.created_at,'updated_at',c.updated_at,
      'last_message',m.body,'last_message_at',m.created_at
    ) as payload
    from public.support_cases c
    left join public.workspaces w on w.id=c.workspace_id
    left join public.events e on e.id=c.event_id
    left join lateral (
      select sm.body,sm.created_at from public.support_case_messages sm
      where sm.case_id=c.id and not sm.is_internal
      order by sm.created_at desc,sm.id desc limit 1
    ) m on true
    where c.requester_id=v_actor
    order by c.updated_at desc
    limit greatest(1,least(coalesce(p_limit,50),100))
  ) q;
  return jsonb_build_object('cases',v_cases);
end;
$$;
revoke all on function private.list_my_support_cases(integer) from public,anon,authenticated;
grant execute on function private.list_my_support_cases(integer) to authenticated;

create or replace function private.get_support_case(p_case_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_is_admin boolean;
  v_case jsonb;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  v_is_admin := private.is_platform_admin();
  select jsonb_build_object(
    'id',c.id,
    'requester_id',c.requester_id,
    'requester_email',case when v_is_admin then u.email else null end,
    'workspace_id',case when v_is_admin or exists (
      select 1 from public.workspace_members wm where wm.workspace_id=c.workspace_id and wm.user_id=v_actor
    ) then c.workspace_id else null end,
    'workspace_name',case when v_is_admin or exists (
      select 1 from public.workspace_members wm where wm.workspace_id=c.workspace_id and wm.user_id=v_actor
    ) then w.name else null end,
    'event_id',c.event_id,'event_title',e.title,'category',c.category,'subject',c.subject,
    'status',c.status,'priority',c.priority,'created_at',c.created_at,'updated_at',c.updated_at,'closed_at',c.closed_at,
    'messages',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',m.id,'author_id',m.author_id,'author_role',m.author_role,
        'is_internal',m.is_internal,'body',m.body,'created_at',m.created_at
      ) order by m.created_at asc,m.id asc)
      from public.support_case_messages m where m.case_id=c.id and (v_is_admin or not m.is_internal)
    ),'[]'::jsonb),
    'audit',case when v_is_admin then coalesce((
      select jsonb_agg(jsonb_build_object(
        'actor_label',a.actor_label,'action',a.action,'old_status',a.old_status,'new_status',a.new_status,
        'old_priority',a.old_priority,'new_priority',a.new_priority,'note',a.note,'created_at',a.created_at
      ) order by a.created_at asc,a.id asc)
      from public.support_case_audit a where a.case_id=c.id
    ),'[]'::jsonb) else '[]'::jsonb end
  ) into v_case
  from public.support_cases c
  join auth.users u on u.id=c.requester_id
  left join public.workspaces w on w.id=c.workspace_id
  left join public.events e on e.id=c.event_id
  where c.id=p_case_id and (c.requester_id=v_actor or v_is_admin);
  if v_case is null then raise exception 'Support case not found or not accessible' using errcode='P0002'; end if;
  return v_case;
end;
$$;
revoke all on function private.get_support_case(uuid) from public,anon,authenticated;
grant execute on function private.get_support_case(uuid) to authenticated;
