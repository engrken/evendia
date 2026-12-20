-- Correct email validation in workspace member invitations.
-- Use a character class for the literal dot to avoid string/regex backslash ambiguity.

alter table public.workspace_member_invites
  drop constraint workspace_member_invites_invited_email_check;

alter table public.workspace_member_invites
  add constraint workspace_member_invites_invited_email_check
  check (
    invited_email = lower(btrim(invited_email))
    and char_length(invited_email) between 5 and 254
    and invited_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  );

create or replace function private_workspace_api.create_workspace_member_invite(
  p_workspace_id uuid,
  p_email text,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_token text;
  v_invite_id uuid;
  v_expires_at timestamptz;
  v_existing_user uuid;
begin
  if v_actor_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_workspace_id is null
    or char_length(v_email) not between 5 and 254
    or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  then
    raise exception 'Enter a valid workspace member email address' using errcode = '22023';
  end if;
  if p_role is null or p_role not in ('planner', 'editor', 'viewer') then
    raise exception 'Invitations can only assign planner, editor, or viewer roles' using errcode = '22023';
  end if;

  perform 1 from public.workspaces w where w.id = p_workspace_id for update;
  if not found or not private_workspace_api.can_manage_workspace(p_workspace_id) then
    raise exception 'Only the workspace owner or admin can invite members' using errcode = '42501';
  end if;

  select u.id into v_existing_user
  from auth.users u
  join public.workspace_members wm on wm.user_id = u.id and wm.workspace_id = p_workspace_id
  where lower(u.email) = v_email
  limit 1;
  if v_existing_user is not null then
    raise exception 'This account is already a member of the workspace' using errcode = '23505';
  end if;

  update public.workspace_member_invites
  set status = 'revoked', revoked_at = now()
  where workspace_id = p_workspace_id and invited_email = v_email and status = 'pending';

  v_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  v_expires_at := now() + interval '30 days';

  insert into public.workspace_member_invites (
    workspace_id, invited_email, invited_role, token_hash, created_by, expires_at
  )
  values (
    p_workspace_id, v_email, p_role,
    extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'),
    v_actor_id, v_expires_at
  )
  returning id into v_invite_id;

  insert into public.workspace_member_audit (
    workspace_id, actor_user_id, target_user_id, invite_id, action, to_role
  )
  values (
    p_workspace_id, v_actor_id,
    (select u.id from auth.users u where lower(u.email) = v_email limit 1),
    v_invite_id, 'invite_created', p_role
  );

  return jsonb_build_object(
    'invite_id', v_invite_id, 'email', v_email, 'role', p_role,
    'token', v_token, 'expires_at', v_expires_at
  );
end;
$$;

revoke all on function private_workspace_api.create_workspace_member_invite(uuid,text,text)
  from public, anon, authenticated;
grant execute on function private_workspace_api.create_workspace_member_invite(uuid,text,text)
  to authenticated;
