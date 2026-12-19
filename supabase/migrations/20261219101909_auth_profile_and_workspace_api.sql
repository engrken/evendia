create or replace function public.create_workspace(p_name text, p_slug text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into public.workspaces (name, slug, created_by)
  values (trim(p_name), trim(p_slug), v_user_id)
  returning id into v_workspace_id;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, v_user_id, 'owner');
  return v_workspace_id;
end;
$$;
revoke all on function public.create_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
revoke insert on public.workspaces from authenticated;

create or replace function public.handle_new_evendia_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_evendia_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_evendia on auth.users;
create trigger on_auth_user_created_evendia after insert on auth.users
for each row execute procedure public.handle_new_evendia_user();

create index if not exists workspaces_created_by_idx on public.workspaces(created_by);
create index if not exists events_created_by_idx on public.events(created_by);
