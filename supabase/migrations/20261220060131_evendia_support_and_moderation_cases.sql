-- Authenticated in-app support and abuse/safety triage.
-- All application tables are private to RPCs; no browser-role table access.

create table public.support_cases (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete restrict,
  workspace_id uuid references public.workspaces(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  category text not null check (category in ('account_access','workspace','event_management','privacy_request','abuse_safety','bug_report','other')),
  subject text not null check (char_length(btrim(subject)) between 4 and 120),
  status text not null default 'open' check (status in ('open','in_progress','waiting_on_requester','resolved','closed')),
  priority text not null default 'normal' check (priority in ('normal','high','urgent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index support_cases_requester_updated_idx on public.support_cases(requester_id,updated_at desc);
create index support_cases_status_updated_idx on public.support_cases(status,priority,updated_at desc);
create index support_cases_workspace_updated_idx on public.support_cases(workspace_id,updated_at desc);
create index support_cases_event_updated_idx on public.support_cases(event_id,updated_at desc);

create table public.support_case_messages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.support_cases(id) on delete restrict,
  author_id uuid not null references auth.users(id) on delete restrict,
  author_role text not null check (author_role in ('requester','platform_admin')),
  is_internal boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  constraint support_case_messages_internal_admin_chk check (not is_internal or author_role='platform_admin')
);
create index support_case_messages_case_created_idx on public.support_case_messages(case_id,created_at asc,id asc);

create table public.support_case_audit (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.support_cases(id) on delete restrict,
  actor_id uuid references auth.users(id) on delete set null,
  actor_label text not null,
  action text not null check (action in ('created','requester_reply','admin_reply','internal_note','status_changed','priority_changed')),
  old_status text,
  new_status text,
  old_priority text,
  new_priority text,
  note text,
  created_at timestamptz not null default now()
);
create index support_case_audit_case_created_idx on public.support_case_audit(case_id,created_at asc,id asc);

alter table public.support_cases enable row level security;
alter table public.support_case_messages enable row level security;
alter table public.support_case_audit enable row level security;
revoke all on public.support_cases from public,anon,authenticated;
revoke all on public.support_case_messages from public,anon,authenticated;
revoke all on public.support_case_audit from public,anon,authenticated;

create or replace function private.create_support_case(p_workspace_id uuid,p_event_id uuid,p_category text,p_subject text,p_body text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_workspace_id uuid := p_workspace_id;
  v_event_workspace_id uuid;
  v_subject text := btrim(coalesce(p_subject,''));
  v_body text := btrim(coalesce(p_body,''));
  v_case_id uuid;
  v_actor_email text;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_category not in ('account_access','workspace','event_management','privacy_request','abuse_safety','bug_report','other') then
    raise exception 'Choose a valid support category' using errcode='22023';
  end if;
  if char_length(v_subject)<4 or char_length(v_subject)>120 then
    raise exception 'Subject must be between 4 and 120 characters' using errcode='22023';
  end if;
  if char_length(v_body)<10 or char_length(v_body)>4000 then
    raise exception 'Message must be between 10 and 4,000 characters' using errcode='22023';
  end if;

  if p_event_id is not null then
    select e.workspace_id into v_event_workspace_id from public.events e
    where e.id=p_event_id and e.archived_at is null;
    if not found then raise exception 'The selected event is unavailable' using errcode='P0002'; end if;
    if v_workspace_id is not null and v_workspace_id<>v_event_workspace_id then
      raise exception 'The selected event does not belong to that workspace' using errcode='22023';
    end if;
    v_workspace_id := v_event_workspace_id;
    if not exists (select 1 from public.workspace_members wm where wm.workspace_id=v_workspace_id and wm.user_id=v_actor)
       and not private.is_active_event_client(p_event_id) then
      raise exception 'You are not authorized to open a case for this event' using errcode='42501';
    end if;
  elsif v_workspace_id is not null then
    if not exists (select 1 from public.workspace_members wm where wm.workspace_id=v_workspace_id and wm.user_id=v_actor) then
      raise exception 'You are not a member of the selected workspace' using errcode='42501';
    end if;
  end if;

  select u.email into v_actor_email from auth.users u where u.id=v_actor;
  insert into public.support_cases(requester_id,workspace_id,event_id,category,subject)
  values(v_actor,v_workspace_id,p_event_id,p_category,v_subject) returning id into v_case_id;
  insert into public.support_case_messages(case_id,author_id,author_role,is_internal,body)
  values(v_case_id,v_actor,'requester',false,v_body);
  insert into public.support_case_audit(case_id,actor_id,actor_label,action,note)
  values(v_case_id,v_actor,coalesce(v_actor_email,'Authenticated user'),'created','Support case opened by its requester.');
  return jsonb_build_object('id',v_case_id,'status','open');
end;
$$;
revoke all on function private.create_support_case(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function private.create_support_case(uuid,uuid,text,text,text) to authenticated;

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
      'id',c.id,'workspace_id',c.workspace_id,'workspace_name',w.name,'event_id',c.event_id,'event_title',e.title,
      'category',c.category,'subject',c.subject,'status',c.status,'priority',c.priority,
      'created_at',c.created_at,'updated_at',c.updated_at,'last_message',m.body,'last_message_at',m.created_at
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
    'id',c.id,'requester_id',c.requester_id,'requester_email',case when v_is_admin then u.email else null end,
    'workspace_id',c.workspace_id,'workspace_name',w.name,'event_id',c.event_id,'event_title',e.title,
    'category',c.category,'subject',c.subject,'status',c.status,'priority',c.priority,
    'created_at',c.created_at,'updated_at',c.updated_at,'closed_at',c.closed_at,
    'messages',coalesce((
      select jsonb_agg(jsonb_build_object('id',m.id,'author_id',m.author_id,'author_role',m.author_role,'is_internal',m.is_internal,'body',m.body,'created_at',m.created_at)
        order by m.created_at asc,m.id asc)
      from public.support_case_messages m where m.case_id=c.id and (v_is_admin or not m.is_internal)
    ),'[]'::jsonb),
    'audit',case when v_is_admin then coalesce((
      select jsonb_agg(jsonb_build_object('actor_label',a.actor_label,'action',a.action,'old_status',a.old_status,'new_status',a.new_status,
       'old_priority',a.old_priority,'new_priority',a.new_priority,'note',a.note,'created_at',a.created_at)
       order by a.created_at asc,a.id asc)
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

create or replace function private.reply_to_support_case(p_case_id uuid,p_body text,p_internal boolean default false)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_case public.support_cases%rowtype;
  v_is_admin boolean;
  v_body text := btrim(coalesce(p_body,''));
  v_actor_email text;
  v_new_status text;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if char_length(v_body)<1 or char_length(v_body)>4000 then
    raise exception 'Reply must be between 1 and 4,000 characters' using errcode='22023';
  end if;
  v_is_admin := private.is_platform_admin();
  select * into v_case from public.support_cases c
  where c.id=p_case_id and (c.requester_id=v_actor or v_is_admin) for update;
  if not found then raise exception 'Support case not found or not accessible' using errcode='P0002'; end if;
  if v_case.status='closed' then raise exception 'This support case is closed' using errcode='22023'; end if;
  if p_internal and not v_is_admin then raise exception 'Only platform administrators can add internal notes' using errcode='42501'; end if;

  select u.email into v_actor_email from auth.users u where u.id=v_actor;
  insert into public.support_case_messages(case_id,author_id,author_role,is_internal,body)
  values(p_case_id,v_actor,case when v_is_admin then 'platform_admin' else 'requester' end,coalesce(p_internal,false),v_body);

  v_new_status := v_case.status;
  if v_is_admin and not coalesce(p_internal,false) then v_new_status := 'waiting_on_requester';
  elsif not v_is_admin then v_new_status := 'open'; end if;

  update public.support_cases set status=v_new_status,updated_at=now(),closed_at=null where id=p_case_id;
  insert into public.support_case_audit(case_id,actor_id,actor_label,action,old_status,new_status,note)
  values(p_case_id,v_actor,coalesce(v_actor_email,case when v_is_admin then 'Platform administrator' else 'Requester' end),
    case when p_internal then 'internal_note' when v_is_admin then 'admin_reply' else 'requester_reply' end,
    v_case.status,v_new_status,case when p_internal then 'Internal administrator note added.' else 'Support conversation reply added.' end);
  return jsonb_build_object('id',p_case_id,'status',v_new_status);
end;
$$;
revoke all on function private.reply_to_support_case(uuid,text,boolean) from public,anon,authenticated;
grant execute on function private.reply_to_support_case(uuid,text,boolean) to authenticated;

create or replace function private.update_support_case(p_case_id uuid,p_status text,p_priority text,p_note text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_case public.support_cases%rowtype;
  v_note text := btrim(coalesce(p_note,''));
  v_actor_email text;
begin
  if v_actor is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  if p_status not in ('open','in_progress','waiting_on_requester','resolved','closed') then
    raise exception 'Choose a valid support status' using errcode='22023';
  end if;
  if p_priority not in ('normal','high','urgent') then
    raise exception 'Choose a valid support priority' using errcode='22023';
  end if;
  if char_length(v_note)<5 or char_length(v_note)>1500 then
    raise exception 'Add an administrator note between 5 and 1,500 characters' using errcode='22023';
  end if;

  select * into v_case from public.support_cases c where c.id=p_case_id for update;
  if not found then raise exception 'Support case not found' using errcode='P0002'; end if;
  select u.email into v_actor_email from auth.users u where u.id=v_actor;
  update public.support_cases set status=p_status,priority=p_priority,updated_at=now(),
    closed_at=case when p_status='closed' then now() else null end where id=p_case_id;

  if v_case.status is distinct from p_status then
    insert into public.support_case_audit(case_id,actor_id,actor_label,action,old_status,new_status,note)
    values(p_case_id,v_actor,coalesce(v_actor_email,'Platform administrator'),'status_changed',v_case.status,p_status,v_note);
  end if;
  if v_case.priority is distinct from p_priority then
    insert into public.support_case_audit(
      case_id,actor_id,actor_label,action,old_priority,new_priority,note
    ) values(
      p_case_id,v_actor,coalesce(v_actor_email,'Platform administrator'),'priority_changed',null,null,v_note
    );
    update public.support_case_audit
    set old_priority=v_case.priority,new_priority=p_priority
    where id=(
      select a.id from public.support_case_audit a
      where a.case_id=p_case_id and a.actor_id=v_actor and a.action='priority_changed'
      order by a.created_at desc,a.id desc limit 1
    );
  end if;
  return jsonb_build_object('id',p_case_id,'status',p_status,'priority',p_priority);
end;
$$;
revoke all on function private.update_support_case(uuid,text,text,text) from public,anon,authenticated;
grant execute on function private.update_support_case(uuid,text,text,text) to authenticated;

create or replace function private.list_platform_support_cases(p_status text default null,p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  v_cases jsonb;
begin
  if not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
  if p_status is not null and p_status not in ('open','in_progress','waiting_on_requester','resolved','closed') then
    raise exception 'Choose a valid support status filter' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(q.payload order by q.updated_at desc),'[]'::jsonb) into v_cases
  from (
    select c.updated_at,jsonb_build_object(
      'id',c.id,'requester_id',c.requester_id,'requester_email',u.email,'workspace_id',c.workspace_id,'workspace_name',w.name,
      'event_id',c.event_id,'event_title',e.title,'category',c.category,'subject',c.subject,'status',c.status,
      'priority',c.priority,'created_at',c.created_at,'updated_at',c.updated_at,'last_message',m.body,'last_message_internal',m.is_internal
    ) as payload
    from public.support_cases c
    join auth.users u on u.id=c.requester_id
    left join public.workspaces w on w.id=c.workspace_id
    left join public.events e on e.id=c.event_id
    left join lateral (
      select sm.body,sm.is_internal from public.support_case_messages sm
      where sm.case_id=c.id order by sm.created_at desc,sm.id desc limit 1
    ) m on true
    where p_status is null or c.status=p_status
    order by c.updated_at desc
    limit greatest(1,least(coalesce(p_limit,100),200))
  ) q;
  return jsonb_build_object('cases',v_cases);
end;
$$;
revoke all on function private.list_platform_support_cases(text,integer) from public,anon,authenticated;
grant execute on function private.list_platform_support_cases(text,integer) to authenticated;

create or replace function public.create_support_case(p_workspace_id uuid,p_event_id uuid,p_category text,p_subject text,p_body text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.create_support_case(p_workspace_id,p_event_id,p_category,p_subject,p_body); $$;
revoke all on function public.create_support_case(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.create_support_case(uuid,uuid,text,text,text) to authenticated;

create or replace function public.list_my_support_cases(p_limit integer default 50)
returns jsonb language sql security invoker set search_path=''
as $$ select private.list_my_support_cases(p_limit); $$;
revoke all on function public.list_my_support_cases(integer) from public,anon,authenticated;
grant execute on function public.list_my_support_cases(integer) to authenticated;

create or replace function public.get_support_case(p_case_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.get_support_case(p_case_id); $$;
revoke all on function public.get_support_case(uuid) from public,anon,authenticated;
grant execute on function public.get_support_case(uuid) to authenticated;

create or replace function public.reply_to_support_case(p_case_id uuid,p_body text,p_internal boolean default false)
returns jsonb language sql security invoker set search_path=''
as $$ select private.reply_to_support_case(p_case_id,p_body,p_internal); $$;
revoke all on function public.reply_to_support_case(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.reply_to_support_case(uuid,text,boolean) to authenticated;

create or replace function public.update_support_case(p_case_id uuid,p_status text,p_priority text,p_note text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.update_support_case(p_case_id,p_status,p_priority,p_note); $$;
revoke all on function public.update_support_case(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.update_support_case(uuid,text,text,text) to authenticated;

create or replace function public.list_platform_support_cases(p_status text default null,p_limit integer default 100)
returns jsonb language sql security invoker set search_path=''
as $$ select private.list_platform_support_cases(p_status,p_limit); $$;
revoke all on function public.list_platform_support_cases(text,integer) from public,anon,authenticated;
grant execute on function public.list_platform_support_cases(text,integer) to authenticated;
