create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner'
    check (role in ('owner', 'admin', 'planner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_id_idx on public.workspace_members(user_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  kind text not null default 'wedding'
    check (kind in ('wedding', 'birthday', 'corporate', 'social', 'conference', 'other')),
  event_date date,
  venue text,
  timezone text not null default 'Asia/Manila',
  status text not null default 'draft'
    check (status in ('draft', 'published', 'completed', 'cancelled')),
  description text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_workspace_id_created_at_idx on public.events(workspace_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.events enable row level security;

create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "workspaces_select_members" on public.workspaces for select to authenticated using (
  exists (select 1 from public.workspace_members wm where wm.workspace_id = workspaces.id and wm.user_id = (select auth.uid()))
);
create policy "workspaces_insert_creator" on public.workspaces for insert to authenticated with check (created_by = (select auth.uid()));
create policy "workspaces_update_admins" on public.workspaces for update to authenticated
using (exists (select 1 from public.workspace_members wm where wm.workspace_id = workspaces.id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin')))
with check (exists (select 1 from public.workspace_members wm where wm.workspace_id = workspaces.id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin')));

create policy "workspace_members_select_self" on public.workspace_members for select to authenticated using (user_id = (select auth.uid()));

create policy "events_select_workspace_members" on public.events for select to authenticated using (
  exists (select 1 from public.workspace_members wm where wm.workspace_id = events.workspace_id and wm.user_id = (select auth.uid()))
);
create policy "events_insert_workspace_editors" on public.events for insert to authenticated with check (
  created_by = (select auth.uid()) and exists (
    select 1 from public.workspace_members wm where wm.workspace_id = events.workspace_id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin','planner','editor')
  )
);
create policy "events_update_workspace_editors" on public.events for update to authenticated
using (exists (select 1 from public.workspace_members wm where wm.workspace_id = events.workspace_id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin','planner','editor')))
with check (exists (select 1 from public.workspace_members wm where wm.workspace_id = events.workspace_id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin','planner','editor')));
create policy "events_delete_workspace_admins" on public.events for delete to authenticated using (
  exists (select 1 from public.workspace_members wm where wm.workspace_id = events.workspace_id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin'))
);

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.workspaces to authenticated;
grant select on public.workspace_members to authenticated;
grant select, insert, update, delete on public.events to authenticated;
