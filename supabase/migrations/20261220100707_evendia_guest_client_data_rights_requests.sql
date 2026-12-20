create table public.event_data_rights_requests (
  id uuid primary key default gen_random_uuid(),
  requester_type text not null check (requester_type in ('guest','client')),
  workspace_id uuid references public.workspaces(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  guest_id uuid references public.event_guests(id) on delete restrict,
  invitation_id uuid references public.event_invitations(id) on delete restrict,
  requester_user_id uuid references auth.users(id) on delete restrict,
  request_type text not null check (request_type in ('access','rectification','erasure','restriction','objection','portability','other')),
  details text not null check (char_length(btrim(details)) between 15 and 2000),
  organizer_status text not null default 'new'
    check (organizer_status in ('new','acknowledged','in_progress','needs_information','fulfilled','declined')),
  organizer_note text,
  organizer_updated_by uuid references auth.users(id) on delete set null,
  organizer_updated_at timestamptz,
  platform_status text not null default 'not_reviewed'
    check (platform_status in ('not_reviewed','reviewing','on_hold','completed','declined','withdrawn')),
  platform_note text,
  platform_reviewed_by uuid references auth.users(id) on delete set null,
  platform_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_data_rights_requester_scope check (
    (requester_type='guest' and workspace_id is not null and event_id is not null
      and guest_id is not null and invitation_id is not null and requester_user_id is null)
    or
    (requester_type='client' and requester_user_id is not null
      and guest_id is null and invitation_id is null
      and ((workspace_id is null and event_id is null) or (workspace_id is not null and event_id is not null)))
  )
);
create index event_data_rights_workspace_created_idx
  on public.event_data_rights_requests(workspace_id,created_at desc) where requester_type='guest';
create index event_data_rights_status_created_idx
  on public.event_data_rights_requests(platform_status,created_at desc);
create index event_data_rights_user_created_idx
  on public.event_data_rights_requests(requester_user_id,created_at desc) where requester_type='client';
create unique index event_data_rights_one_open_guest_invitation_uq
  on public.event_data_rights_requests(invitation_id)
  where requester_type='guest' and organizer_status in ('new','acknowledged','in_progress','needs_information');
create unique index event_data_rights_one_open_client_user_uq
  on public.event_data_rights_requests(requester_user_id)
  where requester_type='client' and platform_status in ('not_reviewed','reviewing','on_hold');

create table public.event_data_rights_request_audit (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.event_data_rights_requests(id) on delete restrict,
  workspace_id uuid references public.workspaces(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  actor_type text not null check (actor_type in ('guest','client','organizer','platform')),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_label text not null,
  action text not null,
  old_organizer_status text,
  new_organizer_status text,
  old_platform_status text,
  new_platform_status text,
  note text,
  created_at timestamptz not null default now()
);
create index event_data_rights_audit_request_created_idx
  on public.event_data_rights_request_audit(request_id,created_at asc,id asc);

create table private.event_data_rights_request_rate_limits (
  invitation_id uuid primary key references public.event_invitations(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts>=0),
  updated_at timestamptz not null default now()
);
revoke all on private.event_data_rights_request_rate_limits from public,anon,authenticated;
alter table public.event_data_rights_requests enable row level security;
alter table public.event_data_rights_request_audit enable row level security;
revoke all on public.event_data_rights_requests from public,anon,authenticated;
revoke all on public.event_data_rights_request_audit from public,anon,authenticated;

create or replace function private.submit_guest_data_rights_request(p_token text,p_request_type text,p_details text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_invitation_id uuid; v_workspace_id uuid; v_event_id uuid; v_guest_id uuid; v_attempts integer; v_request_id uuid;
 v_details text:=btrim(coalesce(p_details,''));
begin
 if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 if p_request_type is null or p_request_type not in ('access','rectification','erasure','restriction','objection','portability','other') then
  return jsonb_build_object('ok',false,'reason','invalid_request');
 end if;
 if char_length(v_details)<15 or char_length(v_details)>2000 then return jsonb_build_object('ok',false,'reason','invalid_request'); end if;
 select i.id,i.workspace_id,i.event_id,i.guest_id into v_invitation_id,v_workspace_id,v_event_id,v_guest_id
 from public.event_invitations i
 join public.event_guests g on g.id=i.guest_id and g.event_id=i.event_id and g.workspace_id=i.workspace_id
 join public.events e on e.id=i.event_id and e.workspace_id=i.workspace_id
 where i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
  and i.revoked_at is null and i.expires_at>now() and g.archived_at is null and e.archived_at is null
 limit 1 for update of i;
 if v_invitation_id is null then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 insert into private.event_data_rights_request_rate_limits(invitation_id,window_started_at,attempts,updated_at)
 values(v_invitation_id,now(),1,now())
 on conflict(invitation_id) do update
 set window_started_at=case when private.event_data_rights_request_rate_limits.window_started_at<=now()-interval '24 hours' then now() else private.event_data_rights_request_rate_limits.window_started_at end,
     attempts=case when private.event_data_rights_request_rate_limits.window_started_at<=now()-interval '24 hours' then 1 else private.event_data_rights_request_rate_limits.attempts+1 end,
     updated_at=now()
 returning attempts into v_attempts;
 if v_attempts>2 then return jsonb_build_object('ok',false,'reason','rate_limited'); end if;
 begin
  insert into public.event_data_rights_requests(requester_type,workspace_id,event_id,guest_id,invitation_id,request_type,details)
  values('guest',v_workspace_id,v_event_id,v_guest_id,v_invitation_id,p_request_type,v_details) returning id into v_request_id;
 exception when unique_violation then
  return jsonb_build_object('ok',false,'reason','already_pending');
 end;
 insert into public.event_data_rights_request_audit(request_id,workspace_id,event_id,actor_type,actor_label,action,new_organizer_status,new_platform_status,note)
 values(v_request_id,v_workspace_id,v_event_id,'guest','Verified invitation holder','submitted','new','not_reviewed',
 'Guest data-rights request submitted through an active private invitation.');
 return jsonb_build_object('ok',true,'request_id',v_request_id);
end;
$$;
revoke all on function private.submit_guest_data_rights_request(text,text,text) from public,anon,authenticated;
grant execute on function private.submit_guest_data_rights_request(text,text,text) to anon,authenticated;
create or replace function public.submit_guest_data_rights_request(p_token text,p_request_type text,p_details text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.submit_guest_data_rights_request(p_token,p_request_type,p_details); $$;
revoke all on function public.submit_guest_data_rights_request(text,text,text) from public,anon,authenticated;
grant execute on function public.submit_guest_data_rights_request(text,text,text) to anon,authenticated;

create or replace function private.submit_client_data_rights_request(p_event_id uuid,p_request_type text,p_details text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid(); v_workspace_id uuid; v_request_id uuid; v_details text:=btrim(coalesce(p_details,''));
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_request_type is null or p_request_type not in ('access','rectification','erasure','restriction','objection','portability','other') then
  raise exception 'Choose a valid data-rights request type' using errcode='22023';
 end if;
 if char_length(v_details)<15 or char_length(v_details)>2000 then raise exception 'Provide request details between 15 and 2,000 characters' using errcode='22023'; end if;
 if p_event_id is null then
  if not exists(select 1 from public.event_client_members ecm join public.events e on e.id=ecm.event_id and e.archived_at is null
    where ecm.user_id=v_actor and ecm.status='active') then
   raise exception 'An active event-client assignment is required' using errcode='42501';
  end if;
 else
  select e.workspace_id into v_workspace_id from public.events e
  join public.event_client_members ecm on ecm.event_id=e.id and ecm.user_id=v_actor and ecm.status='active'
  where e.id=p_event_id and e.archived_at is null;
  if v_workspace_id is null then raise exception 'You do not have active client access to this event' using errcode='42501'; end if;
 end if;
 begin
  insert into public.event_data_rights_requests(requester_type,workspace_id,event_id,requester_user_id,request_type,details)
  values('client',v_workspace_id,p_event_id,v_actor,p_request_type,v_details) returning id into v_request_id;
 exception when unique_violation then
  raise exception 'An active client data-rights request already exists for this account' using errcode='23505';
 end;
 insert into public.event_data_rights_request_audit(request_id,workspace_id,event_id,actor_type,actor_user_id,actor_label,action,new_platform_status,note)
 values(v_request_id,v_workspace_id,p_event_id,'client',v_actor,'Client account','submitted','not_reviewed','Client data-rights request submitted.');
 return jsonb_build_object('id',v_request_id,'status','not_reviewed');
end;
$$;
revoke all on function private.submit_client_data_rights_request(uuid,text,text) from public,anon,authenticated;
grant execute on function private.submit_client_data_rights_request(uuid,text,text) to authenticated;

create or replace function private.get_my_client_data_rights_requests()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid(); v_requests jsonb;
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'event_title',e.title,'request_type',r.request_type,'details',r.details,
 'platform_status',r.platform_status,'created_at',r.created_at,'updated_at',r.updated_at) order by r.created_at desc),'[]'::jsonb)
 into v_requests from public.event_data_rights_requests r
 left join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
 where r.requester_type='client' and r.requester_user_id=v_actor;
 return jsonb_build_object('requests',v_requests);
end;
$$;
revoke all on function private.get_my_client_data_rights_requests() from public,anon,authenticated;
grant execute on function private.get_my_client_data_rights_requests() to authenticated;
create or replace function public.get_my_client_data_rights_requests()
returns jsonb language sql security invoker set search_path=''
as $$ select private.get_my_client_data_rights_requests(); $$;
revoke all on function public.get_my_client_data_rights_requests() from public,anon,authenticated;
grant execute on function public.get_my_client_data_rights_requests() to authenticated;

create or replace function private.withdraw_my_client_data_rights_request(p_request_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid(); v_request public.event_data_rights_requests%rowtype;
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
 select * into v_request from public.event_data_rights_requests
 where id=p_request_id and requester_type='client' and requester_user_id=v_actor for update;
 if not found then raise exception 'Data-rights request not found' using errcode='P0002'; end if;
 if v_request.platform_status not in ('not_reviewed','reviewing','on_hold') then
  raise exception 'This request is no longer open for withdrawal' using errcode='22023';
 end if;
 update public.event_data_rights_requests set platform_status='withdrawn',updated_at=now(),platform_reviewed_at=now() where id=p_request_id;
 insert into public.event_data_rights_request_audit(request_id,workspace_id,event_id,actor_type,actor_user_id,actor_label,action,old_platform_status,new_platform_status,note)
 values(p_request_id,v_request.workspace_id,v_request.event_id,'client',v_actor,'Client account','withdrawn',v_request.platform_status,'withdrawn','Client withdrew the request.');
 return true;
end;
$$;
revoke all on function private.withdraw_my_client_data_rights_request(uuid) from public,anon,authenticated;
grant execute on function private.withdraw_my_client_data_rights_request(uuid) to authenticated;
create or replace function public.submit_client_data_rights_request(p_event_id uuid,p_request_type text,p_details text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.submit_client_data_rights_request(p_event_id,p_request_type,p_details); $$;
revoke all on function public.submit_client_data_rights_request(uuid,text,text) from public,anon,authenticated;
grant execute on function public.submit_client_data_rights_request(uuid,text,text) to authenticated;
create or replace function public.withdraw_my_client_data_rights_request(p_request_id uuid)
returns boolean language sql security invoker set search_path=''
as $$ select private.withdraw_my_client_data_rights_request(p_request_id); $$;
revoke all on function public.withdraw_my_client_data_rights_request(uuid) from public,anon,authenticated;
grant execute on function public.withdraw_my_client_data_rights_request(uuid) to authenticated;

create or replace function private.get_workspace_guest_data_rights_requests(p_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid(); v_requests jsonb;
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if not exists(select 1 from public.workspace_members wm where wm.workspace_id=p_workspace_id and wm.user_id=v_actor and wm.role in ('owner','admin')) then
  raise exception 'Workspace owner or admin authorization required' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(q.payload order by q.created_at desc),'[]'::jsonb) into v_requests
 from (
  select r.created_at,jsonb_build_object('id',r.id,'event_id',r.event_id,'event_title',e.title,
   'guest_name',trim(concat(g.first_name,' ',g.last_name)),'request_type',r.request_type,'details',r.details,
   'organizer_status',r.organizer_status,'organizer_note',r.organizer_note,'created_at',r.created_at,'updated_at',r.updated_at) as payload
  from public.event_data_rights_requests r
  join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
  join public.event_guests g on g.id=r.guest_id and g.event_id=r.event_id and g.workspace_id=r.workspace_id
  where r.requester_type='guest' and r.workspace_id=p_workspace_id order by r.created_at desc limit 200
 ) q;
 return jsonb_build_object('requests',v_requests);
end;
$$;
revoke all on function private.get_workspace_guest_data_rights_requests(uuid) from public,anon,authenticated;
grant execute on function private.get_workspace_guest_data_rights_requests(uuid) to authenticated;

create or replace function private.update_workspace_guest_data_rights_request(p_request_id uuid,p_status text,p_note text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid(); v_request public.event_data_rights_requests%rowtype;
 v_note text:=btrim(coalesce(p_note,'')); v_actor_label text;
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_status is null or p_status not in ('acknowledged','in_progress','needs_information','fulfilled','declined') then
  raise exception 'Choose a valid organizer response status' using errcode='22023';
 end if;
 if char_length(v_note)<5 or char_length(v_note)>1000 then raise exception 'Provide an organizer response note between 5 and 1,000 characters' using errcode='22023'; end if;
 select * into v_request from public.event_data_rights_requests where id=p_request_id and requester_type='guest' for update;
 if not found then raise exception 'Guest data-rights request not found' using errcode='P0002'; end if;
 if not exists(select 1 from public.workspace_members wm where wm.workspace_id=v_request.workspace_id and wm.user_id=v_actor and wm.role in ('owner','admin')) then
  raise exception 'Workspace owner or admin authorization required' using errcode='42501';
 end if;
 select u.email into v_actor_label from auth.users u where u.id=v_actor;
 update public.event_data_rights_requests set organizer_status=p_status,organizer_note=v_note,organizer_updated_by=v_actor,
  organizer_updated_at=now(),updated_at=now() where id=p_request_id;
 insert into public.event_data_rights_request_audit(request_id,workspace_id,event_id,actor_type,actor_user_id,actor_label,action,old_organizer_status,new_organizer_status,note)
 values(p_request_id,v_request.workspace_id,v_request.event_id,'organizer',v_actor,coalesce(v_actor_label,'Workspace organizer'),
  'organizer_updated',v_request.organizer_status,p_status,v_note);
 return jsonb_build_object('id',p_request_id,'status',p_status);
end;
$$;
revoke all on function private.update_workspace_guest_data_rights_request(uuid,text,text) from public,anon,authenticated;
grant execute on function private.update_workspace_guest_data_rights_request(uuid,text,text) to authenticated;

create or replace function private.list_platform_event_data_rights_requests(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_requests jsonb;
begin
 if not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(q.payload order by q.created_at desc),'[]'::jsonb) into v_requests
 from (
  select r.created_at,jsonb_build_object('id',r.id,'requester_type',r.requester_type,'request_type',r.request_type,'details',r.details,
   'workspace_name',w.name,'event_title',e.title,'guest_name',trim(concat(g.first_name,' ',g.last_name)),
   'requester_email',u.email,'organizer_status',r.organizer_status,'organizer_note',r.organizer_note,
   'platform_status',r.platform_status,'platform_note',r.platform_note,'created_at',r.created_at,'updated_at',r.updated_at,
   'audit',coalesce(a.entries,'[]'::jsonb)) as payload
  from public.event_data_rights_requests r
  left join public.workspaces w on w.id=r.workspace_id
  left join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
  left join public.event_guests g on g.id=r.guest_id and g.event_id=r.event_id and g.workspace_id=r.workspace_id
  left join auth.users u on u.id=r.requester_user_id
  left join lateral (
   select jsonb_agg(jsonb_build_object('actor_type',au.actor_type,'actor_label',au.actor_label,'action',au.action,
    'old_organizer_status',au.old_organizer_status,'new_organizer_status',au.new_organizer_status,
    'old_platform_status',au.old_platform_status,'new_platform_status',au.new_platform_status,'note',au.note,'created_at',au.created_at)
    order by au.created_at asc,au.id asc) as entries
   from public.event_data_rights_request_audit au where au.request_id=r.id
  ) a on true
  order by r.created_at desc limit greatest(1,least(coalesce(p_limit,100),200))
 ) q;
 return jsonb_build_object('requests',v_requests);
end;
$$;
revoke all on function private.list_platform_event_data_rights_requests(integer) from public,anon,authenticated;
grant execute on function private.list_platform_event_data_rights_requests(integer) to authenticated;
create or replace function private.review_platform_event_data_rights_request(p_request_id uuid,p_status text,p_note text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid(); v_request public.event_data_rights_requests%rowtype; v_note text:=btrim(coalesce(p_note,''));
begin
 if v_actor is null or not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
 if p_status is null or p_status not in ('reviewing','on_hold','completed','declined') then raise exception 'Choose a valid platform review status' using errcode='22023'; end if;
 if char_length(v_note)<5 or char_length(v_note)>1500 then raise exception 'Provide a platform review note between 5 and 1,500 characters' using errcode='22023'; end if;
 select * into v_request from public.event_data_rights_requests where id=p_request_id for update;
 if not found then raise exception 'Data-rights request not found' using errcode='P0002'; end if;
 if v_request.platform_status in ('completed','declined','withdrawn') then raise exception 'This data-rights request is already closed' using errcode='22023'; end if;
 update public.event_data_rights_requests set platform_status=p_status,platform_note=v_note,platform_reviewed_by=v_actor,
  platform_reviewed_at=now(),updated_at=now() where id=p_request_id;
 insert into public.event_data_rights_request_audit(request_id,workspace_id,event_id,actor_type,actor_user_id,actor_label,action,old_platform_status,new_platform_status,note)
 values(p_request_id,v_request.workspace_id,v_request.event_id,'platform',v_actor,'Platform administrator',
  'platform_review_updated',v_request.platform_status,p_status,v_note);
 return jsonb_build_object('id',p_request_id,'status',p_status);
end;
$$;
revoke all on function private.review_platform_event_data_rights_request(uuid,text,text) from public,anon,authenticated;
grant execute on function private.review_platform_event_data_rights_request(uuid,text,text) to authenticated;

create or replace function public.get_workspace_guest_data_rights_requests(p_workspace_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.get_workspace_guest_data_rights_requests(p_workspace_id); $$;
revoke all on function public.get_workspace_guest_data_rights_requests(uuid) from public,anon,authenticated;
grant execute on function public.get_workspace_guest_data_rights_requests(uuid) to authenticated;
create or replace function public.update_workspace_guest_data_rights_request(p_request_id uuid,p_status text,p_note text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.update_workspace_guest_data_rights_request(p_request_id,p_status,p_note); $$;
revoke all on function public.update_workspace_guest_data_rights_request(uuid,text,text) from public,anon,authenticated;
grant execute on function public.update_workspace_guest_data_rights_request(uuid,text,text) to authenticated;
create or replace function public.list_platform_event_data_rights_requests(p_limit integer default 100)
returns jsonb language sql security invoker set search_path=''
as $$ select private.list_platform_event_data_rights_requests(p_limit); $$;
revoke all on function public.list_platform_event_data_rights_requests(integer) from public,anon,authenticated;
grant execute on function public.list_platform_event_data_rights_requests(integer) to authenticated;
create or replace function public.review_platform_event_data_rights_request(p_request_id uuid,p_status text,p_note text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.review_platform_event_data_rights_request(p_request_id,p_status,p_note); $$;
revoke all on function public.review_platform_event_data_rights_request(uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_platform_event_data_rights_request(uuid,text,text) to authenticated;
