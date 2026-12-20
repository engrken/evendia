-- Recovered source for the already-applied production migration:
-- 20261220102131_evendia_privacy_request_responses
-- Reconstructed from pg_get_functiondef and information_schema on evendia-prod.
-- This file restores migration-source parity; do not replay it against production.

alter table public.event_data_rights_requests
  add column if not exists organizer_response text,
  add column if not exists platform_response text;

alter table public.event_data_rights_request_audit
  add column if not exists requester_response text;

create or replace function private.update_workspace_guest_data_rights_request(
  p_request_id uuid,p_status text,p_note text,p_response text
)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_actor uuid:=auth.uid();
  v_request public.event_data_rights_requests%rowtype;
  v_note text:=btrim(coalesce(p_note,''));
  v_response text:=btrim(coalesce(p_response,''));
  v_actor_label text;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_status is null or p_status not in ('acknowledged','in_progress','needs_information','fulfilled','declined') then
    raise exception 'Choose a valid organizer response status' using errcode='22023';
  end if;
  if char_length(v_note)<5 or char_length(v_note)>1000 then
    raise exception 'Provide an internal handling note between 5 and 1,000 characters' using errcode='22023';
  end if;
  if char_length(v_response)<5 or char_length(v_response)>1500 then
    raise exception 'Provide a guest-facing response between 5 and 1,500 characters' using errcode='22023';
  end if;

  select * into v_request
  from public.event_data_rights_requests
  where id=p_request_id and requester_type='guest'
  for update;
  if not found then raise exception 'Guest data-rights request not found' using errcode='P0002'; end if;
  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id=v_request.workspace_id
      and wm.user_id=v_actor and wm.role in ('owner','admin')
  ) then
    raise exception 'Workspace owner or admin authorization required' using errcode='42501';
  end if;

  select u.email into v_actor_label from auth.users u where u.id=v_actor;
  update public.event_data_rights_requests
  set organizer_status=p_status,organizer_note=v_note,organizer_response=v_response,
      organizer_updated_by=v_actor,organizer_updated_at=now(),updated_at=now()
  where id=p_request_id;

  insert into public.event_data_rights_request_audit(
    request_id,workspace_id,event_id,actor_type,actor_user_id,actor_label,action,
    old_organizer_status,new_organizer_status,note,requester_response
  ) values (
    p_request_id,v_request.workspace_id,v_request.event_id,'organizer',v_actor,
    coalesce(v_actor_label,'Workspace organizer'),'organizer_updated',
    v_request.organizer_status,p_status,v_note,v_response
  );
  return jsonb_build_object('id',p_request_id,'status',p_status);
end;
$function$;

revoke all on function private.update_workspace_guest_data_rights_request(uuid,text,text,text)
  from public,anon,authenticated;
grant execute on function private.update_workspace_guest_data_rights_request(uuid,text,text,text)
  to authenticated;

create or replace function public.update_workspace_guest_data_rights_request(
  p_request_id uuid,p_status text,p_note text,p_response text
)
returns jsonb language sql security invoker set search_path=''
as $function$
  select private.update_workspace_guest_data_rights_request(p_request_id,p_status,p_note,p_response);
$function$;

revoke all on function public.update_workspace_guest_data_rights_request(uuid,text,text,text)
  from public,anon,authenticated;
grant execute on function public.update_workspace_guest_data_rights_request(uuid,text,text,text)
  to authenticated;

create or replace function private.review_platform_event_data_rights_request(
  p_request_id uuid,p_status text,p_note text,p_response text
)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_actor uuid:=auth.uid();
  v_request public.event_data_rights_requests%rowtype;
  v_note text:=btrim(coalesce(p_note,''));
  v_response text:=btrim(coalesce(p_response,''));
begin
  if v_actor is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  if p_status is null or p_status not in ('reviewing','on_hold','completed','declined') then
    raise exception 'Choose a valid platform review status' using errcode='22023';
  end if;
  if char_length(v_note)<5 or char_length(v_note)>1500 then
    raise exception 'Provide an internal review note between 5 and 1,500 characters' using errcode='22023';
  end if;
  if char_length(v_response)>1500 then
    raise exception 'Requester-facing response must be 1,500 characters or fewer' using errcode='22023';
  end if;
  if p_status in ('completed','declined') and char_length(v_response)<5 then
    raise exception 'Provide a response to the requester before closing this review' using errcode='22023';
  end if;

  select * into v_request from public.event_data_rights_requests
  where id=p_request_id for update;
  if not found then raise exception 'Data-rights request not found' using errcode='P0002'; end if;
  if v_request.platform_status in ('completed','declined','withdrawn') then
    raise exception 'This data-rights request is already closed' using errcode='22023';
  end if;

  update public.event_data_rights_requests
  set platform_status=p_status,platform_note=v_note,
      platform_response=coalesce(nullif(v_response,''),platform_response),
      platform_reviewed_by=v_actor,platform_reviewed_at=now(),updated_at=now()
  where id=p_request_id;

  insert into public.event_data_rights_request_audit(
    request_id,workspace_id,event_id,actor_type,actor_user_id,actor_label,action,
    old_platform_status,new_platform_status,note,requester_response
  ) values (
    p_request_id,v_request.workspace_id,v_request.event_id,'platform',v_actor,
    'Platform administrator','platform_review_updated',
    v_request.platform_status,p_status,v_note,nullif(v_response,'')
  );
  return jsonb_build_object('id',p_request_id,'status',p_status);
end;
$function$;

revoke all on function private.review_platform_event_data_rights_request(uuid,text,text,text)
  from public,anon,authenticated;
grant execute on function private.review_platform_event_data_rights_request(uuid,text,text,text)
  to authenticated;

create or replace function public.review_platform_event_data_rights_request(
  p_request_id uuid,p_status text,p_note text,p_response text
)
returns jsonb language sql security invoker set search_path=''
as $function$
  select private.review_platform_event_data_rights_request(p_request_id,p_status,p_note,p_response);
$function$;

revoke all on function public.review_platform_event_data_rights_request(uuid,text,text,text)
  from public,anon,authenticated;
grant execute on function public.review_platform_event_data_rights_request(uuid,text,text,text)
  to authenticated;

create or replace function private.get_guest_data_rights_requests(p_token text)
returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare
  v_invitation_id uuid;
  v_requests jsonb;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return jsonb_build_object('requests','[]'::jsonb);
  end if;

  select i.id into v_invitation_id
  from public.event_invitations i
  join public.event_guests g on g.id=i.guest_id and g.event_id=i.event_id and g.workspace_id=i.workspace_id
  join public.events e on e.id=i.event_id and e.workspace_id=i.workspace_id
  where i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
    and i.revoked_at is null and i.expires_at>now()
    and g.archived_at is null and e.archived_at is null
  limit 1;

  if v_invitation_id is null then return jsonb_build_object('requests','[]'::jsonb); end if;

  select coalesce(jsonb_agg(q.payload order by q.created_at desc),'[]'::jsonb)
  into v_requests
  from (
    select r.created_at,jsonb_build_object(
      'request_type',r.request_type,
      'organizer_status',r.organizer_status,
      'organizer_response',r.organizer_response,
      'platform_response',r.platform_response,
      'created_at',r.created_at,
      'updated_at',r.updated_at
    ) as payload
    from public.event_data_rights_requests r
    where r.requester_type='guest' and r.invitation_id=v_invitation_id
    order by r.created_at desc
    limit 10
  ) q;

  return jsonb_build_object('requests',v_requests);
end;
$function$;

revoke all on function private.get_guest_data_rights_requests(text)
  from public,anon,authenticated;
grant execute on function private.get_guest_data_rights_requests(text)
  to anon,authenticated;

create or replace function public.get_guest_data_rights_requests(p_token text)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.get_guest_data_rights_requests(p_token); $function$;

revoke all on function public.get_guest_data_rights_requests(text)
  from public,anon,authenticated;
grant execute on function public.get_guest_data_rights_requests(text)
  to anon,authenticated;

create or replace function private.get_my_client_data_rights_requests()
returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare
  v_actor uuid:=auth.uid();
  v_requests jsonb;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'event_title',e.title,'request_type',r.request_type,'details',r.details,
    'platform_status',r.platform_status,'platform_response',r.platform_response,
    'created_at',r.created_at,'updated_at',r.updated_at
  ) order by r.created_at desc),'[]'::jsonb)
  into v_requests
  from public.event_data_rights_requests r
  left join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
  where r.requester_type='client' and r.requester_user_id=v_actor;
  return jsonb_build_object('requests',v_requests);
end;
$function$;

revoke all on function private.get_my_client_data_rights_requests()
  from public,anon,authenticated;
grant execute on function private.get_my_client_data_rights_requests()
  to authenticated;

create or replace function public.get_my_client_data_rights_requests()
returns jsonb language sql security invoker set search_path=''
as $function$ select private.get_my_client_data_rights_requests(); $function$;

revoke all on function public.get_my_client_data_rights_requests()
  from public,anon,authenticated;
grant execute on function public.get_my_client_data_rights_requests()
  to authenticated;

create or replace function private.list_platform_event_data_rights_requests(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare v_requests jsonb;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(q.payload order by q.created_at desc),'[]'::jsonb)
  into v_requests
  from (
    select r.created_at,jsonb_build_object(
      'id',r.id,'requester_type',r.requester_type,'request_type',r.request_type,'details',r.details,
      'workspace_name',w.name,'event_title',e.title,
      'guest_name',trim(concat(g.first_name,' ',g.last_name)),
      'requester_email',u.email,
      'organizer_status',r.organizer_status,'organizer_note',r.organizer_note,
      'organizer_response',r.organizer_response,
      'platform_status',r.platform_status,'platform_note',r.platform_note,
      'platform_response',r.platform_response,
      'created_at',r.created_at,'updated_at',r.updated_at,
      'audit',coalesce(a.entries,'[]'::jsonb)
    ) as payload
    from public.event_data_rights_requests r
    left join public.workspaces w on w.id=r.workspace_id
    left join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
    left join public.event_guests g on g.id=r.guest_id and g.event_id=r.event_id and g.workspace_id=r.workspace_id
    left join auth.users u on u.id=r.requester_user_id
    left join lateral (
      select jsonb_agg(jsonb_build_object(
        'actor_type',au.actor_type,'actor_label',au.actor_label,'action',au.action,
        'old_organizer_status',au.old_organizer_status,'new_organizer_status',au.new_organizer_status,
        'old_platform_status',au.old_platform_status,'new_platform_status',au.new_platform_status,
        'note',au.note,'requester_response',au.requester_response,'created_at',au.created_at
      ) order by au.created_at asc,au.id asc) as entries
      from public.event_data_rights_request_audit au where au.request_id=r.id
    ) a on true
    order by r.created_at desc
    limit greatest(1,least(coalesce(p_limit,100),200))
  ) q;
  return jsonb_build_object('requests',v_requests);
end;
$function$;

revoke all on function private.list_platform_event_data_rights_requests(integer)
  from public,anon,authenticated;
grant execute on function private.list_platform_event_data_rights_requests(integer)
  to authenticated;

create or replace function public.list_platform_event_data_rights_requests(p_limit integer default 100)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.list_platform_event_data_rights_requests(p_limit); $function$;

revoke all on function public.list_platform_event_data_rights_requests(integer)
  from public,anon,authenticated;
grant execute on function public.list_platform_event_data_rights_requests(integer)
  to authenticated;
