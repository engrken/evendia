drop policy if exists "workspaces_select_creator" on public.workspaces;
create policy "workspaces_select_creator" on public.workspaces for select to authenticated
using (created_by = (select auth.uid()));

drop policy if exists "workspace_members_insert_initial_owner" on public.workspace_members;
create policy "workspace_members_insert_initial_owner" on public.workspace_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and role = 'owner'
  and exists (select 1 from public.workspaces w where w.id = workspace_members.workspace_id and w.created_by = (select auth.uid()))
);
grant insert on public.workspaces to authenticated;
grant insert on public.workspace_members to authenticated;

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
  insert into public.workspace_members (workspace_id, user_id, role) values (v_workspace_id, v_user_id, 'owner');
  return v_workspace_id;
end;
$$;
revoke all on function public.create_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
revoke all on schema private from public, anon, authenticated;
revoke all on function private.create_workspace(text, text) from public, anon, authenticated;
