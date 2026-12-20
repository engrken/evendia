-- Anonymous visitor reports for public event websites. The public write is
-- mediated by a Turnstile-verifying Edge Function and a service-role-only RPC.

create table public.public_event_safety_reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  event_id uuid not null references public.events(id) on delete restrict,
  website_slug text not null check (website_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category text not null check (category in ('privacy_concern','harassment_safety','misleading_information','invitation_misuse','other')),
  details text not null check (char_length(btrim(details)) between 15 and 2000),
  status text not null default 'new' check (status in ('new','reviewing','resolved','dismissed')),
  priority text not null default 'normal' check (priority in ('normal','high','urgent')),
  review_note text,
  reviewer_id uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_event_safety_reports_review_note_length
    check (review_note is null or char_length(btrim(review_note)) between 5 and 1500)
);
create index public_event_safety_reports_status_priority_updated_idx
  on public.public_event_safety_reports(status,priority,updated_at desc);
create index public_event_safety_reports_event_created_idx
  on public.public_event_safety_reports(event_id,created_at desc);

create table public.public_event_safety_report_audit (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.public_event_safety_reports(id) on delete restrict,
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
create index public_event_safety_report_audit_report_created_idx
  on public.public_event_safety_report_audit(report_id,created_at,id);

alter table public.public_event_safety_reports enable row level security;
alter table public.public_event_safety_report_audit enable row level security;
revoke all on public.public_event_safety_reports from public,anon,authenticated;
revoke all on public.public_event_safety_report_audit from public,anon,authenticated;

create table private.public_event_safety_report_rate_limits (
  event_id uuid primary key references public.events(id) on delete cascade,
  hour_window_started_at timestamptz not null,
  hourly_attempts integer not null check (hourly_attempts > 0),
  day_window_started_at timestamptz not null,
  daily_attempts integer not null check (daily_attempts > 0),
  updated_at timestamptz not null default now()
);
revoke all on private.public_event_safety_report_rate_limits from public,anon,authenticated;

create or replace function private.submit_public_event_safety_report_impl(p_slug text,p_category text,p_details text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_event_id uuid;
  v_workspace_id uuid;
  v_hourly_attempts integer;
  v_daily_attempts integer;
  v_details text := btrim(coalesce(p_details,''));
begin
  if current_setting('request.jwt.claim.role',true) is distinct from 'service_role' then
    raise exception 'Trusted report gateway required' using errcode='42501';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug)>80 then
    return jsonb_build_object('ok',false,'reason','unavailable');
  end if;
  if p_category is null or p_category not in ('privacy_concern','harassment_safety','misleading_information','invitation_misuse','other') then
    return jsonb_build_object('ok',false,'reason','invalid_report');
  end if;
  if char_length(v_details)<15 or char_length(v_details)>2000 then
    return jsonb_build_object('ok',false,'reason','invalid_report');
  end if;

  select e.id,e.workspace_id into v_event_id,v_workspace_id
  from public.event_websites ew
  join public.events e on e.id=ew.event_id and e.workspace_id=ew.workspace_id
  where ew.published_slug=p_slug and ew.status='published'
    and ew.published_content is not null and e.archived_at is null
  limit 1 for update of ew;

  if v_event_id is null then return jsonb_build_object('ok',false,'reason','unavailable'); end if;

  insert into private.public_event_safety_report_rate_limits(
    event_id,hour_window_started_at,hourly_attempts,day_window_started_at,daily_attempts,updated_at
  )
  values(v_event_id,date_trunc('hour',now()),1,date_trunc('day',now()),1,now())
  on conflict(event_id) do update
    set hour_window_started_at=case
          when private.public_event_safety_report_rate_limits.hour_window_started_at<=date_trunc('hour',now())-interval '1 hour'
          then date_trunc('hour',now())
          else private.public_event_safety_report_rate_limits.hour_window_started_at end,
        hourly_attempts=case
          when private.public_event_safety_report_rate_limits.hour_window_started_at<=date_trunc('hour',now())-interval '1 hour'
          then 1 else private.public_event_safety_report_rate_limits.hourly_attempts+1 end,
        day_window_started_at=case
          when private.public_event_safety_report_rate_limits.day_window_started_at<date_trunc('day',now())
          then date_trunc('day',now())
          else private.public_event_safety_report_rate_limits.day_window_started_at end,
        daily_attempts=case
          when private.public_event_safety_report_rate_limits.day_window_started_at<date_trunc('day',now())
          then 1 else private.public_event_safety_report_rate_limits.daily_attempts+1 end,
        updated_at=now()
  returning hourly_attempts,daily_attempts into v_hourly_attempts,v_daily_attempts;

  if v_hourly_attempts>10 or v_daily_attempts>50 then
    return jsonb_build_object('ok',false,'reason','rate_limited');
  end if;

  insert into public.public_event_safety_reports(workspace_id,event_id,website_slug,category,details)
  values(v_workspace_id,v_event_id,p_slug,p_category,v_details);
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function private.submit_public_event_safety_report_impl(text,text,text) from public,anon,authenticated,service_role;
grant execute on function private.submit_public_event_safety_report_impl(text,text,text) to service_role;

create or replace function public.submit_public_event_safety_report(p_slug text,p_category text,p_details text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.submit_public_event_safety_report_impl(p_slug,p_category,p_details);
$$;
revoke all on function public.submit_public_event_safety_report(text,text,text) from public,anon,authenticated;
grant execute on function public.submit_public_event_safety_report(text,text,text) to service_role;

create or replace function private.list_platform_public_event_safety_reports(p_status text default null,p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_reports jsonb;
begin
  if not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
  if p_status is not null and p_status not in ('new','reviewing','resolved','dismissed') then
    raise exception 'Choose a valid public event report status filter' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(q.payload order by q.updated_at desc),'[]'::jsonb) into v_reports
  from (
    select r.updated_at,jsonb_build_object(
      'id',r.id,'event_title',e.title,'workspace_name',w.name,'website_slug',r.website_slug,
      'category',r.category,'details_preview',left(r.details,320),'status',r.status,'priority',r.priority,
      'created_at',r.created_at,'updated_at',r.updated_at,'review_note',r.review_note
    ) as payload
    from public.public_event_safety_reports r
    join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
    join public.workspaces w on w.id=r.workspace_id
    where p_status is null or r.status=p_status
    order by r.updated_at desc limit greatest(1,least(coalesce(p_limit,100),200))
  ) q;
  return jsonb_build_object('reports',v_reports);
end;
$$;
revoke all on function private.list_platform_public_event_safety_reports(text,integer) from public,anon,authenticated;
grant execute on function private.list_platform_public_event_safety_reports(text,integer) to authenticated;
create or replace function public.list_platform_public_event_safety_reports(p_status text default null,p_limit integer default 100)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.list_platform_public_event_safety_reports(p_status,p_limit);
$$;
revoke all on function public.list_platform_public_event_safety_reports(text,integer) from public,anon,authenticated;
grant execute on function public.list_platform_public_event_safety_reports(text,integer) to authenticated;

create or replace function private.get_platform_public_event_safety_report(p_report_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_report jsonb;
begin
  if not private.is_platform_admin() then raise exception 'Platform administrator AAL2 authorization required' using errcode='42501'; end if;
  select jsonb_build_object(
    'id',r.id,'event_title',e.title,'workspace_name',w.name,'website_slug',r.website_slug,
    'category',r.category,'details',r.details,'status',r.status,'priority',r.priority,
    'review_note',r.review_note,'reviewed_at',r.reviewed_at,'created_at',r.created_at,'updated_at',r.updated_at,
    'audit',coalesce((
      select jsonb_agg(jsonb_build_object('actor_label',a.actor_label,'action',a.action,'old_status',a.old_status,
        'new_status',a.new_status,'old_priority',a.old_priority,'new_priority',a.new_priority,
        'note',a.note,'created_at',a.created_at) order by a.created_at asc,a.id asc)
      from public.public_event_safety_report_audit a where a.report_id=r.id
    ),'[]'::jsonb)
  ) into v_report
  from public.public_event_safety_reports r
  join public.events e on e.id=r.event_id and e.workspace_id=r.workspace_id
  join public.workspaces w on w.id=r.workspace_id
  where r.id=p_report_id;
  if v_report is null then raise exception 'Public event safety report not found' using errcode='P0002'; end if;
  return v_report;
end;
$$;
revoke all on function private.get_platform_public_event_safety_report(uuid) from public,anon,authenticated;
grant execute on function private.get_platform_public_event_safety_report(uuid) to authenticated;
create or replace function public.get_platform_public_event_safety_report(p_report_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.get_platform_public_event_safety_report(p_report_id);
$$;
revoke all on function public.get_platform_public_event_safety_report(uuid) from public,anon,authenticated;
grant execute on function public.get_platform_public_event_safety_report(uuid) to authenticated;

create or replace function private.update_platform_public_event_safety_report(p_report_id uuid,p_status text,p_priority text,p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_report public.public_event_safety_reports%rowtype;
  v_note text := btrim(coalesce(p_note,''));
  v_actor_email text;
begin
  if v_actor is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  if p_status is null or p_status not in ('new','reviewing','resolved','dismissed') then raise exception 'Choose a valid report status' using errcode='22023'; end if;
  if p_priority is null or p_priority not in ('normal','high','urgent') then raise exception 'Choose a valid report priority' using errcode='22023'; end if;
  if char_length(v_note)<5 or char_length(v_note)>1500 then raise exception 'Add a review note between 5 and 1,500 characters' using errcode='22023'; end if;
  select * into v_report from public.public_event_safety_reports r where r.id=p_report_id for update;
  if not found then raise exception 'Public event safety report not found' using errcode='P0002'; end if;
  select u.email into v_actor_email from auth.users u where u.id=v_actor;
  update public.public_event_safety_reports
  set status=p_status,priority=p_priority,review_note=v_note,reviewer_id=v_actor,reviewed_at=now(),updated_at=now()
  where id=p_report_id;
  insert into public.public_event_safety_report_audit(report_id,actor_id,actor_label,action,old_status,new_status,old_priority,new_priority,note)
  values(p_report_id,v_actor,coalesce(v_actor_email,'Platform administrator'),'review_updated',
    v_report.status,p_status,v_report.priority,p_priority,v_note);
  return jsonb_build_object('id',p_report_id,'status',p_status,'priority',p_priority);
end;
$$;
revoke all on function private.update_platform_public_event_safety_report(uuid,text,text,text) from public,anon,authenticated;
grant execute on function private.update_platform_public_event_safety_report(uuid,text,text,text) to authenticated;
create or replace function public.update_platform_public_event_safety_report(p_report_id uuid,p_status text,p_priority text,p_note text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.update_platform_public_event_safety_report(p_report_id,p_status,p_priority,p_note);
$$;
revoke all on function public.update_platform_public_event_safety_report(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.update_platform_public_event_safety_report(uuid,text,text,text) to authenticated;
