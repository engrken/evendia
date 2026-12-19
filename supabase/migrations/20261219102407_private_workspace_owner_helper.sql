drop policy if exists "workspace_members_insert_initial_owner" on public.workspace_members;
revoke insert on public.workspace_members from authenticated;

create or replace function private.add_workspace_owner(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if not exists (select 1 from public.workspaces where id = p_workspace_id and created_by = v_user_id) then
    raise exception 'Workspace owner check failed' using errcode = '42501';
  end if;
  insert into public.workspace_members (workspace_id, user_id, role) values (p_workspace_id, v_user_id, 'owner');
end;
$$;
revoke all on function private.add_workspace_owner(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.add_workspace_owner(uuid) to authenticated;

create or replace function public.create_workspace(p_name text, p_slug text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_workspace_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into public.workspaces (name, slug, created_by) values (trim(p_name), trim(p_slug), v_user_id)
  returning id into v_workspace_id;
  perform private.add_workspace_owner(v_workspace_id);
  return v_workspace_id;
end;
$$;
revoke all on function public.create_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
