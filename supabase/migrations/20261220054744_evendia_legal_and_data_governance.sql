-- Versioned terms/privacy acknowledgement records and a non-destructive
-- workspace erasure request/review workflow. This migration adds no purge path.

create table public.user_legal_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  portal text not null check (portal in ('organizer','client','admin')),
  accepted_at timestamptz not null default now(),
  primary key (user_id, terms_version, privacy_version, portal)
);
alter table public.user_legal_acceptances enable row level security;
revoke all on public.user_legal_acceptances from public, anon, authenticated;

create or replace function private.record_user_legal_acceptance(
  p_terms_version text,
  p_privacy_version text,
  p_portal text
)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if p_terms_version <> '2026-12-20-v1'
     or p_privacy_version <> '2026-12-20-v1'
     or p_portal not in ('organizer','client','admin') then
    raise exception 'Unsupported legal document version or portal' using errcode='22023';
  end if;
  insert into public.user_legal_acceptances(user_id,terms_version,privacy_version,portal)
  values(auth.uid(),p_terms_version,p_privacy_version,p_portal)
  on conflict (user_id,terms_version,privacy_version,portal) do nothing;
  return true;
end;
$$;
revoke all on function private.record_user_legal_acceptance(text,text,text) from public,anon,authenticated;
grant execute on function private.record_user_legal_acceptance(text,text,text) to authenticated;

create or replace function public.record_user_legal_acceptance(
  p_terms_version text,
  p_privacy_version text,
  p_portal text
)
returns boolean language sql security invoker set search_path=''
as $$ select private.record_user_legal_acceptance(p_terms_version,p_privacy_version,p_portal); $$;
revoke all on function public.record_user_legal_acceptance(text,text,text) from public,anon,authenticated;
grant execute on function public.record_user_legal_acceptance(text,text,text) to authenticated;


create table public.workspace_data_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  requested_by uuid not null references auth.users(id) on delete restrict,
  request_type text not null default 'workspace_erasure' check (request_type='workspace_erasure'),
  request_reason text not null check (char_length(trim(request_reason)) between 10 and 1000),
  status text not null default 'requested'
    check (status in ('requested','under_review','on_hold','declined','withdrawn','closed')),
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  closed_at timestamptz
);
create index workspace_data_requests_workspace_created_idx
  on public.workspace_data_requests(workspace_id,requested_at desc);
create index workspace_data_requests_status_created_idx
  on public.workspace_data_requests(status,requested_at desc);
create unique index workspace_data_requests_one_open_per_workspace_uq
  on public.workspace_data_requests(workspace_id)
  where status in ('requested','under_review','on_hold');

create table public.workspace_data_request_audit (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.workspace_data_requests(id) on delete restrict,
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_label text not null,
  action text not null check (action in ('requested','under_review','on_hold','declined','withdrawn','closed')),
  note text,
  created_at timestamptz not null default now()
);
create index workspace_data_request_audit_request_created_idx
  on public.workspace_data_request_audit(request_id,created_at asc,id asc);

alter table public.workspace_data_requests enable row level security;
alter table public.workspace_data_request_audit enable row level security;
revoke all on public.workspace_data_requests from public,anon,authenticated;
revoke all on public.workspace_data_request_audit from public,anon,authenticated;

create or replace function private.request_workspace_data_erasure(p_workspace_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_label text;
  v_reason text := btrim(coalesce(p_reason,''));
  v_request_id uuid;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if p_workspace_id is null then
    raise exception 'Choose a workspace' using errcode='22004';
  end if;
  if char_length(v_reason)<10 or char_length(v_reason)>1000 then
    raise exception 'Provide a reason between 10 and 1,000 characters' using errcode='22023';
  end if;
  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=p_workspace_id and wm.user_id=v_actor and wm.role='owner'
  ) then
    raise exception 'Only the workspace owner can request workspace erasure' using errcode='42501';
  end if;

  select u.email into v_actor_label from auth.users u where u.id=v_actor;
  begin
    insert into public.workspace_data_requests(workspace_id,requested_by,request_reason)
    values(p_workspace_id,v_actor,v_reason)
    returning id into v_request_id;
  exception when unique_violation then
    raise exception 'An active data request already exists for this workspace' using errcode='23505';
  end;

  insert into public.workspace_data_request_audit(
    request_id,workspace_id,actor_user_id,actor_label,action,note
  ) values (
    v_request_id,p_workspace_id,v_actor,coalesce(v_actor_label,'Workspace owner'),
    'requested','Workspace erasure request submitted for review.'
  );
  return jsonb_build_object('id',v_request_id,'status','requested');
end;
$$;
revoke all on function private.request_workspace_data_erasure(uuid,text) from public,anon,authenticated;
grant execute on function private.request_workspace_data_erasure(uuid,text) to authenticated;

create or replace function private.get_my_workspace_data_requests(p_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_requests jsonb;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=p_workspace_id and wm.user_id=v_actor and wm.role='owner'
  ) then
    raise exception 'Only the workspace owner can view its data requests' using errcode='42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'status',r.status,'request_reason',r.request_reason,
    'requested_at',r.requested_at,'updated_at',r.updated_at,
    'reviewed_at',r.reviewed_at,'review_note',r.review_note,'closed_at',r.closed_at
  ) order by r.requested_at desc),'[]'::jsonb)
  into v_requests
  from public.workspace_data_requests r
  where r.workspace_id=p_workspace_id;
  return jsonb_build_object('requests',v_requests);
end;
$$;
revoke all on function private.get_my_workspace_data_requests(uuid) from public,anon,authenticated;
grant execute on function private.get_my_workspace_data_requests(uuid) to authenticated;

create or replace function private.withdraw_workspace_data_request(p_request_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_workspace_id uuid;
  v_status text;
  v_actor_label text;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  select r.workspace_id,r.status into v_workspace_id,v_status
  from public.workspace_data_requests r where r.id=p_request_id for update;
  if not found then
    raise exception 'Data request not found' using errcode='P0002';
  end if;
  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=v_workspace_id and wm.user_id=v_actor and wm.role='owner'
  ) then
    raise exception 'Only the workspace owner can withdraw this request' using errcode='42501';
  end if;
  if v_status not in ('requested','under_review','on_hold') then
    raise exception 'This request can no longer be withdrawn' using errcode='22023';
  end if;

  update public.workspace_data_requests
  set status='withdrawn',updated_at=now(),reviewed_at=coalesce(reviewed_at,now())
  where id=p_request_id;
  select u.email into v_actor_label from auth.users u where u.id=v_actor;
  insert into public.workspace_data_request_audit(
    request_id,workspace_id,actor_user_id,actor_label,action,note
  ) values (
    p_request_id,v_workspace_id,v_actor,coalesce(v_actor_label,'Workspace owner'),
    'withdrawn','Workspace owner withdrew the request. No workspace data was deleted.'
  );
  return true;
end;
$$;
revoke all on function private.withdraw_workspace_data_request(uuid) from public,anon,authenticated;
grant execute on function private.withdraw_workspace_data_request(uuid) to authenticated;

create or replace function private.list_platform_workspace_data_requests(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  v_requests jsonb;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;

  select coalesce(jsonb_agg(q.payload order by q.requested_at desc),'[]'::jsonb)
  into v_requests
  from (
    select r.requested_at,
      jsonb_build_object(
        'id',r.id,'workspace_id',r.workspace_id,'workspace_name',w.name,
        'status',r.status,'request_reason',r.request_reason,
        'requester_email',requester.email,'owner_email',owner_user.email,
        'requested_at',r.requested_at,'updated_at',r.updated_at,
        'reviewed_at',r.reviewed_at,'review_note',r.review_note,'closed_at',r.closed_at,
        'history',coalesce(a.entries,'[]'::jsonb)
      ) as payload
    from public.workspace_data_requests r
    join public.workspaces w on w.id=r.workspace_id
    left join auth.users requester on requester.id=r.requested_by
    left join public.workspace_members owner_member
      on owner_member.workspace_id=r.workspace_id and owner_member.role='owner'
    left join auth.users owner_user on owner_user.id=owner_member.user_id
    left join lateral (
      select jsonb_agg(jsonb_build_object(
        'action',e.action,'actor_label',e.actor_label,'note',e.note,'created_at',e.created_at
      ) order by e.created_at asc,e.id asc) as entries
      from public.workspace_data_request_audit e where e.request_id=r.id
    ) a on true
    order by r.requested_at desc
    limit greatest(1,least(coalesce(p_limit,50),100))
  ) q;
  return jsonb_build_object('requests',v_requests);
end;
$$;
revoke all on function private.list_platform_workspace_data_requests(integer) from public,anon,authenticated;
grant execute on function private.list_platform_workspace_data_requests(integer) to authenticated;

create or replace function private.review_workspace_data_request(
  p_request_id uuid,p_decision text,p_note text
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_workspace_id uuid;
  v_current_status text;
  v_actor_label text;
  v_note text := btrim(coalesce(p_note,''));
begin
  if v_actor is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  if p_decision not in ('under_review','on_hold','declined','closed') then
    raise exception 'Choose a valid non-destructive review status' using errcode='22023';
  end if;
  if char_length(v_note)<5 or char_length(v_note)>1500 then
    raise exception 'Provide a review note between 5 and 1,500 characters' using errcode='22023';
  end if;

  select r.workspace_id,r.status into v_workspace_id,v_current_status
  from public.workspace_data_requests r where r.id=p_request_id for update;
  if not found then
    raise exception 'Data request not found' using errcode='P0002';
  end if;
  if v_current_status not in ('requested','under_review','on_hold') then
    raise exception 'This data request is no longer open for review' using errcode='22023';
  end if;

  select u.email into v_actor_label from auth.users u where u.id=v_actor;
  update public.workspace_data_requests
  set status=p_decision,updated_at=now(),reviewed_by=v_actor,reviewed_at=now(),
      review_note=v_note,closed_at=case when p_decision='closed' then now() else null end
  where id=p_request_id;

  insert into public.workspace_data_request_audit(
    request_id,workspace_id,actor_user_id,actor_label,action,note
  ) values (
    p_request_id,v_workspace_id,v_actor,coalesce(v_actor_label,'Platform administrator'),
    p_decision,v_note
  );
  return jsonb_build_object('id',p_request_id,'status',p_decision);
end;
$$;
revoke all on function private.review_workspace_data_request(uuid,text,text) from public,anon,authenticated;
grant execute on function private.review_workspace_data_request(uuid,text,text) to authenticated;

create or replace function public.request_workspace_data_erasure(p_workspace_id uuid,p_reason text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.request_workspace_data_erasure(p_workspace_id,p_reason); $$;
revoke all on function public.request_workspace_data_erasure(uuid,text) from public,anon,authenticated;
grant execute on function public.request_workspace_data_erasure(uuid,text) to authenticated;

create or replace function public.get_my_workspace_data_requests(p_workspace_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.get_my_workspace_data_requests(p_workspace_id); $$;
revoke all on function public.get_my_workspace_data_requests(uuid) from public,anon,authenticated;
grant execute on function public.get_my_workspace_data_requests(uuid) to authenticated;

create or replace function public.withdraw_workspace_data_request(p_request_id uuid)
returns boolean language sql security invoker set search_path=''
as $$ select private.withdraw_workspace_data_request(p_request_id); $$;
revoke all on function public.withdraw_workspace_data_request(uuid) from public,anon,authenticated;
grant execute on function public.withdraw_workspace_data_request(uuid) to authenticated;

create or replace function public.list_platform_workspace_data_requests(p_limit integer default 50)
returns jsonb language sql security invoker set search_path=''
as $$ select private.list_platform_workspace_data_requests(p_limit); $$;
revoke all on function public.list_platform_workspace_data_requests(integer) from public,anon,authenticated;
grant execute on function public.list_platform_workspace_data_requests(integer) to authenticated;

create or replace function public.review_workspace_data_request(p_request_id uuid,p_decision text,p_note text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.review_workspace_data_request(p_request_id,p_decision,p_note); $$;
revoke all on function public.review_workspace_data_request(uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_workspace_data_request(uuid,text,text) to authenticated;
