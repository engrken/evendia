-- Qualify pgcrypto functions because these SECURITY DEFINER routines deliberately use an empty search_path.

create or replace function private.create_event_client_invite(p_event_id uuid,p_email text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_actor_id uuid:=auth.uid(); v_email text:=lower(trim(coalesce(p_email,'')));
 v_token text; v_invite_id uuid; v_expires_at timestamptz;
begin
 if v_actor_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_event_id is null or char_length(v_email) not between 5 and 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
  raise exception 'Enter a valid email address for the client' using errcode='22023';
 end if;
 perform 1 from public.events where id=p_event_id and archived_at is null for update;
 if not found or not private.can_manage_event_client_access(p_event_id) then
  raise exception 'Only the event workspace owner or admin can invite a client' using errcode='42501';
 end if;
 update public.event_client_invites set status='revoked',revoked_at=now()
 where event_id=p_event_id and invited_email=v_email and status='pending';
 v_token:=rtrim(translate(encode(extensions.gen_random_bytes(32),'base64'),'+/','-_'),'=');
 v_expires_at:=now()+interval '30 days';
 insert into public.event_client_invites(event_id,invited_email,token_hash,created_by,expires_at)
 values(p_event_id,v_email,extensions.digest(convert_to(v_token,'UTF8'),'sha256'),v_actor_id,v_expires_at)
 returning id into v_invite_id;
 return jsonb_build_object('invite_id',v_invite_id,'email',v_email,'token',v_token,'expires_at',v_expires_at);
end;
$$;
revoke all on function private.create_event_client_invite(uuid,text) from public,anon;
grant execute on function private.create_event_client_invite(uuid,text) to authenticated;

create or replace function private.preview_event_client_invite(p_token text)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_preview jsonb;
begin
 if p_token is null or char_length(p_token)<>43 then return null; end if;
 select jsonb_build_object('event_id',e.id,'event_title',e.title,'event_kind',e.kind,'event_date',e.event_date,'venue',e.venue,'expires_at',i.expires_at)
 into v_preview
 from public.event_client_invites i join public.events e on e.id=i.event_id
 where i.token_hash=extensions.digest(convert_to(p_token,'UTF8'),'sha256')
   and i.status='pending' and i.expires_at>now() and e.archived_at is null;
 return v_preview;
end;
$$;
revoke all on function private.preview_event_client_invite(text) from public,anon;
grant execute on function private.preview_event_client_invite(text) to authenticated;

create or replace function private_client_api.preview_event_client_invite(p_token text)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_preview jsonb;
begin
 if p_token is null or char_length(p_token)<>43 then return null; end if;
 select jsonb_build_object('event_id',e.id,'event_title',e.title,'event_kind',e.kind,'event_date',e.event_date,'venue',e.venue,'expires_at',i.expires_at)
 into v_preview
 from public.event_client_invites i join public.events e on e.id=i.event_id
 where i.token_hash=extensions.digest(convert_to(p_token,'UTF8'),'sha256')
   and i.status='pending' and i.expires_at>now() and e.archived_at is null;
 return v_preview;
end;
$$;
revoke all on function private_client_api.preview_event_client_invite(text) from public;
grant execute on function private_client_api.preview_event_client_invite(text) to anon,authenticated;

create or replace function private.claim_event_client_invite(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_user_id uuid:=auth.uid(); v_user_email text; v_confirmed_at timestamptz;
 v_invite public.event_client_invites%rowtype; v_event public.events%rowtype;
begin
 if v_user_id is null then raise exception 'Sign in before accepting this client invitation' using errcode='28000'; end if;
 if p_token is null or char_length(p_token)<>43 then raise exception 'This invitation is invalid, expired, or has been revoked' using errcode='22023'; end if;
 select lower(u.email),u.email_confirmed_at into v_user_email,v_confirmed_at from auth.users u where u.id=v_user_id;
 if v_user_email is null or v_confirmed_at is null then
  raise exception 'Verify your email address before accepting this invitation' using errcode='42501';
 end if;
 select * into v_invite from public.event_client_invites i
 where i.token_hash=extensions.digest(convert_to(p_token,'UTF8'),'sha256') for update;
 if not found or v_invite.status<>'pending' or v_invite.expires_at<=now() then
  raise exception 'This invitation is invalid, expired, or has been revoked' using errcode='22023';
 end if;
 if v_invite.invited_email<>v_user_email then
  raise exception 'Sign in with the verified email address the organizer invited' using errcode='42501';
 end if;
 select * into v_event from public.events e where e.id=v_invite.event_id and e.archived_at is null;
 if not found then raise exception 'This event is no longer available for client access' using errcode='22023'; end if;
 insert into public.event_client_members(event_id,user_id,granted_by,revoked_by,status,granted_at,revoked_at,client_email)
 values(v_invite.event_id,v_user_id,v_invite.created_by,null,'active',now(),null,v_user_email)
 on conflict(event_id,user_id) do update set granted_by=excluded.granted_by,revoked_by=null,status='active',
   granted_at=now(),revoked_at=null,client_email=excluded.client_email;
 update public.event_client_invites set status='accepted',accepted_by=v_user_id,accepted_at=now() where id=v_invite.id;
 return jsonb_build_object('event_id',v_event.id,'event_title',v_event.title);
end;
$$;
revoke all on function private.claim_event_client_invite(text) from public,anon;
grant execute on function private.claim_event_client_invite(text) to authenticated;
