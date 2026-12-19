drop policy if exists "workspace_members_select_colleagues" on public.workspace_members;
drop policy if exists "workspace_members_insert_initial_owner" on public.workspace_members;
drop policy if exists "workspace_members_select_self" on public.workspace_members;
create policy "workspace_members_select_self" on public.workspace_members for select to authenticated
using (user_id = (select auth.uid()));

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.create_workspace(p_name text, p_slug text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  insert into public.workspaces (name, slug, created_by)
  values (trim(p_name), trim(p_slug), v_user_id)
  returning id into v_workspace_id;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, v_user_id, 'owner');
  return v_workspace_id;
end;
$$;
revoke all on function private.create_workspace(text, text) from public, anon;
grant execute on function private.create_workspace(text, text) to authenticated;
