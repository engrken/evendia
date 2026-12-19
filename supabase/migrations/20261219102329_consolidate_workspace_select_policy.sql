drop policy if exists "workspaces_select_creator" on public.workspaces;
drop policy if exists "workspaces_select_members" on public.workspaces;
create policy "workspaces_select_access" on public.workspaces for select to authenticated
using (
  created_by = (select auth.uid())
  or exists (select 1 from public.workspace_members wm where wm.workspace_id = workspaces.id and wm.user_id = (select auth.uid()))
);
