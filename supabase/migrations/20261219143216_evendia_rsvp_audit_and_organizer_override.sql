create table public.event_guest_rsvp_audit (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  guest_id uuid not null,
  invitation_id uuid not null,
  previous_invitation_id uuid,
  action text not null check (action in ('created','updated')),
  actor_type text not null check (actor_type in ('guest','organizer','system')),
  actor_id uuid references auth.users(id) on delete restrict,
  previous_response text check (previous_response is null or previous_response in ('attending','declined','undecided')),
  response text not null check (response in ('attending','declined','undecided')),
  previous_plus_one_attending boolean,
  plus_one_attending boolean not null,
  reason text check (reason is null or reason in ('host_confirmation','guest_request','manual_correction','other')),
  created_at timestamptz not null default now(),
  constraint event_guest_rsvp_audit_guest_fk foreign key (guest_id,event_id,workspace_id)
    references public.event_guests(id,event_id,workspace_id) on delete restrict,
  constraint event_guest_rsvp_audit_invitation_fk foreign key (invitation_id,event_id,workspace_id)
    references public.event_invitations(id,event_id,workspace_id) on delete restrict,
  constraint event_guest_rsvp_audit_previous_invitation_fk foreign key (previous_invitation_id,event_id,workspace_id)
    references public.event_invitations(id,event_id,workspace_id) on delete restrict,
  constraint event_guest_rsvp_audit_actor_reason_check check (
    (actor_type='organizer' and actor_id is not null and reason is not null)
    or (actor_type in ('guest','system') and actor_id is null and reason is null)
  )
);
create index event_guest_rsvp_audit_event_created_idx on public.event_guest_rsvp_audit(event_id,created_at desc);
create index event_guest_rsvp_audit_guest_created_idx on public.event_guest_rsvp_audit(guest_id,created_at desc);
alter table public.event_guest_rsvp_audit enable row level security;
revoke all on public.event_guest_rsvp_audit from public,anon,authenticated;
grant select on public.event_guest_rsvp_audit to authenticated;
create policy event_guest_rsvp_audit_select_editors on public.event_guest_rsvp_audit for select to authenticated using (
 exists(select 1 from public.workspace_members wm where wm.workspace_id=event_guest_rsvp_audit.workspace_id and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
);

grant insert,update on public.event_guest_rsvps to authenticated;
drop policy if exists event_guest_rsvps_insert_editors on public.event_guest_rsvps;
create policy event_guest_rsvps_insert_editors on public.event_guest_rsvps for insert to authenticated with check (
 exists(select 1 from public.workspace_members wm where wm.workspace_id=event_guest_rsvps.workspace_id and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
 and exists(select 1 from public.events e where e.id=event_guest_rsvps.event_id and e.workspace_id=event_guest_rsvps.workspace_id and e.archived_at is null)
 and exists(select 1 from public.event_guests g where g.id=event_guest_rsvps.guest_id and g.event_id=event_guest_rsvps.event_id and g.workspace_id=event_guest_rsvps.workspace_id and g.archived_at is null)
 and exists(select 1 from public.event_invitations i where i.id=event_guest_rsvps.invitation_id and i.guest_id=event_guest_rsvps.guest_id and i.event_id=event_guest_rsvps.event_id and i.workspace_id=event_guest_rsvps.workspace_id)
);
drop policy if exists event_guest_rsvps_update_editors on public.event_guest_rsvps;
create policy event_guest_rsvps_update_editors on public.event_guest_rsvps for update to authenticated using (
 exists(select 1 from public.workspace_members wm where wm.workspace_id=event_guest_rsvps.workspace_id and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
 and exists(select 1 from public.events e where e.id=event_guest_rsvps.event_id and e.workspace_id=event_guest_rsvps.workspace_id and e.archived_at is null)
) with check (
 exists(select 1 from public.workspace_members wm where wm.workspace_id=event_guest_rsvps.workspace_id and wm.user_id=(select auth.uid()) and wm.role in('owner','admin','planner','editor'))
 and exists(select 1 from public.events e where e.id=event_guest_rsvps.event_id and e.workspace_id=event_guest_rsvps.workspace_id and e.archived_at is null)
 and exists(select 1 from public.event_guests g where g.id=event_guest_rsvps.guest_id and g.event_id=event_guest_rsvps.event_id and g.workspace_id=event_guest_rsvps.workspace_id and g.archived_at is null)
 and exists(select 1 from public.event_invitations i where i.id=event_guest_rsvps.invitation_id and i.guest_id=event_guest_rsvps.guest_id and i.event_id=event_guest_rsvps.event_id and i.workspace_id=event_guest_rsvps.workspace_id)
);

create or replace function private.log_event_guest_rsvp_audit()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_actor_setting text;v_actor_type text;v_actor_id uuid;v_reason text;
begin
 if tg_op='UPDATE' and old.response is not distinct from new.response
   and old.plus_one_attending is not distinct from new.plus_one_attending
   and old.invitation_id is not distinct from new.invitation_id then return new;end if;
 v_actor_setting:=nullif(current_setting('evendia.rsvp_actor_type',true),'');
 if v_actor_setting='guest' then v_actor_type:='guest';
 elsif auth.uid() is not null then v_actor_type:='organizer';
 else v_actor_type:='system';end if;
 if v_actor_type='organizer' then
  v_actor_id:=auth.uid();v_reason:=nullif(current_setting('evendia.rsvp_actor_reason',true),'');
 else v_actor_id:=null;v_reason:=null;end if;
 insert into public.event_guest_rsvp_audit(workspace_id,event_id,guest_id,invitation_id,previous_invitation_id,action,actor_type,actor_id,previous_response,response,previous_plus_one_attending,plus_one_attending,reason)
 values(new.workspace_id,new.event_id,new.guest_id,new.invitation_id,case when tg_op='UPDATE' then old.invitation_id else null end,
  case when tg_op='INSERT' then 'created' else 'updated' end,v_actor_type,v_actor_id,
  case when tg_op='UPDATE' then old.response else null end,new.response,
  case when tg_op='UPDATE' then old.plus_one_attending else null end,new.plus_one_attending,v_reason);
 return new;
end;$$;
revoke all on function private.log_event_guest_rsvp_audit() from public,anon,authenticated;
drop trigger if exists event_guest_rsvps_audit_after_write on public.event_guest_rsvps;
create trigger event_guest_rsvps_audit_after_write after insert or update on public.event_guest_rsvps for each row execute function private.log_event_guest_rsvp_audit();

create or replace function public.override_event_guest_rsvp(p_event_id uuid,p_guest_id uuid,p_invitation_id uuid,p_response text,p_plus_one_attending boolean,p_reason text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_workspace_id uuid;v_plus_one_allowed boolean;v_rsvp public.event_guest_rsvps%rowtype;
begin
 if auth.uid() is null then raise exception 'Authenticated organizer required' using errcode='28000';end if;
 if p_event_id is null or p_guest_id is null or p_invitation_id is null or p_response is null
   or p_response not in('attending','declined','undecided') or p_plus_one_attending is null
   or p_reason is null or p_reason not in('host_confirmation','guest_request','manual_correction','other') then
  raise exception 'Invalid organizer RSVP override parameters' using errcode='22023';end if;
 select e.workspace_id into v_workspace_id from public.events e join public.workspace_members wm on wm.workspace_id=e.workspace_id
 where e.id=p_event_id and e.archived_at is null and wm.user_id=auth.uid() and wm.role in('owner','admin','planner','editor') for update of e;
 if v_workspace_id is null then raise exception 'Organizer RSVP override access denied' using errcode='42501';end if;
 select g.plus_one_allowed into v_plus_one_allowed from public.event_guests g
 where g.id=p_guest_id and g.event_id=p_event_id and g.workspace_id=v_workspace_id and g.archived_at is null for update;
 if not found then raise exception 'Active event guest not found' using errcode='23503';end if;
 if p_plus_one_attending and (not v_plus_one_allowed or p_response<>'attending') then
  raise exception 'The selected guest cannot bring a plus-one for this response' using errcode='23514';end if;
 if not exists(select 1 from public.event_invitations i where i.id=p_invitation_id and i.guest_id=p_guest_id and i.event_id=p_event_id and i.workspace_id=v_workspace_id) then
  raise exception 'A matching invitation record is required for the RSVP override' using errcode='23503';end if;
 perform set_config('evendia.rsvp_actor_type','organizer',true);
 perform set_config('evendia.rsvp_actor_reason',p_reason,true);
 insert into public.event_guest_rsvps(workspace_id,event_id,guest_id,invitation_id,response,plus_one_attending,responded_at)
 values(v_workspace_id,p_event_id,p_guest_id,p_invitation_id,p_response,p_plus_one_attending,now())
 on conflict(guest_id) do update set invitation_id=excluded.invitation_id,response=excluded.response,
 plus_one_attending=excluded.plus_one_attending,responded_at=now(),updated_at=now()
 returning * into v_rsvp;
 return jsonb_build_object('guest_id',v_rsvp.guest_id,'response',v_rsvp.response,'plus_one_attending',v_rsvp.plus_one_attending,'responded_at',v_rsvp.responded_at);
end;$$;
revoke all on function public.override_event_guest_rsvp(uuid,uuid,uuid,text,boolean,text) from public,anon;
grant execute on function public.override_event_guest_rsvp(uuid,uuid,uuid,text,boolean,text) to authenticated;

create or replace function private.submit_public_event_rsvp_impl(p_token text,p_response text,p_plus_one_attending boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_invitation_id uuid;v_workspace_id uuid;v_event_id uuid;v_guest_id uuid;v_plus_one_allowed boolean;v_attempts integer;v_rsvp public.event_guest_rsvps%rowtype;
begin
 if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then return jsonb_build_object('ok',false,'reason','unavailable');end if;
 if p_response is null or p_response not in('attending','declined','undecided') or p_plus_one_attending is null then return jsonb_build_object('ok',false,'reason','invalid_response');end if;
 select i.id,i.workspace_id,i.event_id,g.id,g.plus_one_allowed into v_invitation_id,v_workspace_id,v_event_id,v_guest_id,v_plus_one_allowed
 from public.event_invitations i join public.event_guests g on g.id=i.guest_id and g.event_id=i.event_id and g.workspace_id=i.workspace_id
 join public.events e on e.id=i.event_id and e.workspace_id=i.workspace_id
 where i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and i.revoked_at is null and i.expires_at>now()
 and g.archived_at is null and e.archived_at is null limit 1 for update of i;
 if v_invitation_id is null then return jsonb_build_object('ok',false,'reason','unavailable');end if;
 insert into private.event_invitation_rate_limits(invitation_id,window_started_at,attempts,updated_at) values(v_invitation_id,now(),1,now())
 on conflict(invitation_id) do update set
 window_started_at=case when private.event_invitation_rate_limits.window_started_at<=now()-interval '15 minutes' then now() else private.event_invitation_rate_limits.window_started_at end,
 attempts=case when private.event_invitation_rate_limits.window_started_at<=now()-interval '15 minutes' then 1 else private.event_invitation_rate_limits.attempts+1 end,
 updated_at=now() returning attempts into v_attempts;
 if v_attempts>10 then return jsonb_build_object('ok',false,'reason','rate_limited');end if;
 if p_plus_one_attending and (not v_plus_one_allowed or p_response<>'attending') then return jsonb_build_object('ok',false,'reason','invalid_response');end if;
 perform set_config('evendia.rsvp_actor_type','guest',true);
 perform set_config('evendia.rsvp_actor_reason','',true);
 insert into public.event_guest_rsvps(workspace_id,event_id,guest_id,invitation_id,response,plus_one_attending,responded_at)
 values(v_workspace_id,v_event_id,v_guest_id,v_invitation_id,p_response,p_plus_one_attending,now())
 on conflict(guest_id) do update set invitation_id=excluded.invitation_id,response=excluded.response,
 plus_one_attending=excluded.plus_one_attending,responded_at=now(),updated_at=now()
 returning * into v_rsvp;
 return jsonb_build_object('ok',true,'rsvp',jsonb_build_object('response',v_rsvp.response,'plus_one_attending',v_rsvp.plus_one_attending,'responded_at',v_rsvp.responded_at));
end;$$;
revoke all on function private.submit_public_event_rsvp_impl(text,text,boolean) from public;
grant execute on function private.submit_public_event_rsvp_impl(text,text,boolean) to anon,authenticated;
