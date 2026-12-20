-- Invitation-verified guest safety reports. No anonymous public-website intake.
create table public.guest_safety_reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  event_id uuid not null references public.events(id) on delete restrict,
  invitation_id uuid not null,
  category text not null check (category in ('privacy_concern','harassment_safety','misleading_information','invitation_misuse','other')),
  details text not null check (char_length(btrim(details)) between 15 and 2000),
  status text not null default 'new' check (status in ('new','reviewing','resolved','dismissed')),
  priority text not null default 'normal' check (priority in ('normal','high','urgent')),
  review_note text,
  reviewer_id uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guest_safety_reports_invitation_event_workspace_fk foreign key (invitation_id,event_id,workspace_id)
    references public.event_invitations(id,event_id,workspace_id) on delete restrict,
  constraint guest_safety_reports_review_note_length check (review_note is null or char_length(btrim(review_note)) between 5 and 1500)
);
create index guest_safety_reports_status_priority_updated_idx on public.guest_safety_reports(status,priority,updated_at desc);
create index guest_safety_reports_event_created_idx on public.guest_safety_reports(event_id,created_at desc);
create table public.guest_safety_report_audit (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.guest_safety_reports(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  actor_label text not null,
  action text not null check (action in ('review_updated')),
  old_status text not null,
  new_status text not null,
  old_priority text not null,
  new_priority text not null,
  note text not null check (char_length(btrim(note)) between 5 and 1500),
  created_at timestamptz not null default now()
);
create index guest_safety_report_audit_report_created_idx on public.guest_safety_report_audit(report_id,created_at,id);
alter table public.guest_safety_reports enable row level security;
alter table public.guest_safety_report_audit enable row level security;
revoke all on public.guest_safety_reports from public,anon,authenticated;
revoke all on public.guest_safety_report_audit from public,anon,authenticated;
create table private.guest_safety_report_rate_limits (
  invitation_id uuid primary key references public.event_invitations(id) on delete cascade,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts > 0),
  updated_at timestamptz not null default now()
);
revoke all on private.guest_safety_report_rate_limits from public,anon,authenticated;
create or replace function private.submit_guest_safety_report_impl(p_token text,p_category text,p_details text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_invitation_id uuid; v_workspace_id uuid; v_event_id uuid; v_attempts integer;
  v_details text := btrim(coalesce(p_details,''));
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
  if p_category is null or p_category not in ('privacy_concern','harassment_safety','misleading_information','invitation_misuse','other') then
    return jsonb_build_object('ok',false,'reason','invalid_report');
  end if;
  if char_length(v_details)<15 or char_length(v_details)>2000 then return jsonb_build_object('ok',false,'reason','invalid_report'); end if;
  select i.id,i.workspace_id,i.event_id into v_invitation_id,v_workspace_id,v_event_id
  from public.event_invitations i
  join public.event_guests g on g.id=i.guest_id and g.event_id=i.event_id and g.workspace_id=i.workspace_id
  join public.events e on e.id=i.event_id and e.workspace_id=i.workspace_id
  where i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
    and i.revoked_at is null and i.expires_at>now() and g.archived_at is null and e.archived_at is null
  limit 1 for update of i;
  if v_invitation_id is null then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
  insert into private.guest_safety_report_rate_limits(invitation_id,window_started_at,attempts,updated_at)
  values(v_invitation_id,now(),1,now())
  on conflict(invitation_id) do update
    set window_started_at=case when private.guest_safety_report_rate_limits.window_started_at<=now()-interval '24 hours' then now() else private.guest_safety_report_rate_limits.window_started_at end,
        attempts=case when private.guest_safety_report_rate_limits.window_started_at<=now()-interval '24 hours' then 1 else private.guest_safety_report_rate_limits.attempts+1 end,
        updated_at=now()
  returning attempts into v_attempts;
  if v_attempts>2 then return jsonb_build_object('ok',false,'reason','rate_limited'); end if;
  insert into public.guest_safety_reports(workspace_id,event_id,invitation_id,category,details)
  values(v_workspace_id,v_event_id,v_invitation_id,p_category,v_details);
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function private.submit_guest_safety_report_impl(text,text,text) from public,anon,authenticated;
grant execute on function private.submit_guest_safety_report_impl(text,text,text) to anon,authenticated;
create or replace function public.submit_guest_safety_report(p_token text,p_category text,p_details text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.submit_guest_safety_report_impl(p_token,p_category,p_details);
$$;
revoke all on function public.submit_guest_safety_report(text,text,text) from public,anon,authenticated;
grant execute on function public.submit_guest_safety_report(text,text,text) to anon,authenticated;
create or replace function private.list_platform_guest_safety_reports(p_status text default null,p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_reports jsonb;
begin
  if not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
  if p_status is not null and p_status not in ('new','reviewing','resolved','dismissed') then raise exception 'Choose a valid guest safety report status filter' using errcode='22023'; end if;
  select coalesce(jsonb_agg(q.payload order by q.updated_at desc),'[]'::jsonb) into v_reports
  from (
    select r.updated_at,jsonb_build_object(
      'id',r.id,'event_title',e.title,'workspace_name',w.name,'category',r.category,
      'details_preview',left(r.details,320),'status',r.status,'priority',r.priority,
      'created_at',r.created_at,'updated_at',r.updated_at,'review_note',r.review_note
    ) as payload
    from public.guest_safety_reports r
    join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
    join public.workspaces w on w.id=r.workspace_id
    where p_status is null or r.status=p_status
    order by r.updated_at desc limit greatest(1,least(coalesce(p_limit,100),200))
  ) q;
  return jsonb_build_object('reports',v_reports);
end;
$$;
revoke all on function private.list_platform_guest_safety_reports(text,integer) from public,anon,authenticated;
grant execute on function private.list_platform_guest_safety_reports(text,integer) to authenticated;
create or replace function public.list_platform_guest_safety_reports(p_status text default null,p_limit integer default 100)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.list_platform_guest_safety_reports(p_status,p_limit);
$$;
revoke all on function public.list_platform_guest_safety_reports(text,integer) from public,anon,authenticated;
grant execute on function public.list_platform_guest_safety_reports(text,integer) to authenticated;
create or replace function private.get_platform_guest_safety_report(p_report_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_report jsonb;
begin
  if not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
  select jsonb_build_object(
    'id',r.id,'event_title',e.title,'workspace_name',w.name,'category',r.category,'details',r.details,
    'status',r.status,'priority',r.priority,'review_note',r.review_note,'reviewed_at',r.reviewed_at,
    'created_at',r.created_at,'updated_at',r.updated_at,
    'audit',coalesce((
      select jsonb_agg(jsonb_build_object('actor_label',a.actor_label,'action',a.action,
        'old_status',a.old_status,'new_status',a.new_status,'old_priority',a.old_priority,
        'new_priority',a.new_priority,'note',a.note,'created_at',a.created_at)
      order by a.created_at asc,a.id asc)
      from public.guest_safety_report_audit a where a.report_id=r.id
    ),'[]'::jsonb)
  ) into v_report
  from public.guest_safety_reports r
  join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
  join public.workspaces w on w.id=r.workspace_id
  where r.id=p_report_id;
  if v_report is null then raise exception 'Guest safety report not found' using errcode='P0002'; end if;
  return v_report;
end;
$$;
revoke all on function private.get_platform_guest_safety_report(uuid) from public,anon,authenticated;
grant execute on function private.get_platform_guest_safety_report(uuid) to authenticated;
create or replace function public.get_platform_guest_safety_report(p_report_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.get_platform_guest_safety_report(p_report_id);
$$;
revoke all on function public.get_platform_guest_safety_report(uuid) from public,anon,authenticated;
grant execute on function public.get_platform_guest_safety_report(uuid) to authenticated;
create or replace function private.update_platform_guest_safety_report(p_report_id uuid,p_status text,p_priority text,p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_report public.guest_safety_reports%rowtype;
  v_note text := btrim(coalesce(p_note,'')); v_actor_email text;
begin
  if v_actor is null or not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
  if p_status is null or p_status not in ('new','reviewing','resolved','dismissed') then raise exception 'Choose a valid guest safety report status' using errcode='22023'; end if;
  if p_priority is null or p_priority not in ('normal','high','urgent') then raise exception 'Choose a valid report priority' using errcode='22023'; end if;
  if char_length(v_note)<5 or char_length(v_note)>1500 then raise exception 'Add a review note between 5 and 1,500 characters' using errcode='22023'; end if;
  select * into v_report from public.guest_safety_reports r where r.id=p_report_id for update;
  if not found then raise exception 'Guest safety report not found' using errcode='P0002'; end if;
  select u.email into v_actor_email from auth.users u where u.id=v_actor;
  update public.guest_safety_reports set status=p_status,priority=p_priority,review_note=v_note,
    reviewer_id=v_actor,reviewed_at=now(),updated_at=now() where id=p_report_id;
  insert into public.guest_safety_report_audit(report_id,actor_id,actor_label,action,old_status,new_status,old_priority,new_priority,note)
  values(p_report_id,v_actor,coalesce(v_actor_email,'Platform administrator'),'review_updated',v_report.status,p_status,v_report.priority,p_priority,v_note);
  return jsonb_build_object('id',p_report_id,'status',p_status,'priority',p_priority);
end;
$$;
revoke all on function private.update_platform_guest_safety_report(uuid,text,text,text) from public,anon,authenticated;
grant execute on function private.update_platform_guest_safety_report(uuid,text,text,text) to authenticated;
create or replace function public.update_platform_guest_safety_report(p_report_id uuid,p_status text,p_priority text,p_note text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.update_platform_guest_safety_report(p_report_id,p_status,p_priority,p_note);
$$;
revoke all on function public.update_platform_guest_safety_report(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.update_platform_guest_safety_report(uuid,text,text,text) to authenticated;
