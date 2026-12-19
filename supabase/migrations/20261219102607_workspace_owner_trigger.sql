create or replace function private.assign_workspace_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or new.created_by <> auth.uid() then
    raise exception 'Workspace creator identity check failed' using errcode = '42501';
  end if;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;
revoke all on function private.assign_workspace_creator_as_owner() from public, anon, authenticated;
drop trigger if exists assign_workspace_creator_as_owner on public.workspaces;
create trigger assign_workspace_creator_as_owner after insert on public.workspaces
for each row execute procedure private.assign_workspace_creator_as_owner();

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
  return v_workspace_id;
end;
$$;
revoke all on function public.create_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;

revoke all on schema private from public, anon, authenticated;
revoke all on function private.add_workspace_owner(uuid) from public, anon, authenticated;
revoke all on function private.create_workspace(text, text) from public, anon, authenticated;
