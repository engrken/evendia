create table public.event_websites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_id uuid not null unique references public.events(id) on delete cascade,
  slug text not null unique,
  published_slug text unique,
  template_key text not null default 'garden' check (template_key in ('garden', 'editorial', 'minimal')),
  site_title text not null,
  headline text not null,
  host_names text,
  welcome_message text not null default '',
  show_event_date boolean not null default true,
  show_venue boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_content jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_websites_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint event_websites_published_slug_format check (published_slug is null or published_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint event_websites_site_title_length check (char_length(site_title) between 2 and 120),
  constraint event_websites_headline_length check (char_length(headline) between 2 and 160),
  constraint event_websites_host_names_length check (host_names is null or char_length(host_names) <= 140),
  constraint event_websites_welcome_length check (char_length(welcome_message) <= 1800),
  constraint event_websites_published_consistency check (
    (status = 'draft' and published_content is null and published_slug is null)
    or (status = 'published' and published_content is not null and published_slug is not null and published_at is not null)
  )
);
create index event_websites_workspace_id_idx on public.event_websites(workspace_id);
alter table public.event_websites enable row level security;
create policy event_websites_select_workspace_members on public.event_websites for select to authenticated
using (exists (select 1 from public.workspace_members wm where wm.workspace_id = event_websites.workspace_id and wm.user_id = (select auth.uid())));
create policy event_websites_insert_workspace_editors on public.event_websites for insert to authenticated
with check (
  exists (select 1 from public.workspace_members wm where wm.workspace_id = event_websites.workspace_id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin','planner','editor'))
  and exists (select 1 from public.events e where e.id = event_websites.event_id and e.workspace_id = event_websites.workspace_id and e.archived_at is null)
);
create policy event_websites_update_workspace_editors on public.event_websites for update to authenticated
using (
  exists (select 1 from public.workspace_members wm where wm.workspace_id = event_websites.workspace_id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin','planner','editor'))
  and exists (select 1 from public.events e where e.id = event_websites.event_id and e.workspace_id = event_websites.workspace_id and e.archived_at is null)
)
with check (
  exists (select 1 from public.workspace_members wm where wm.workspace_id = event_websites.workspace_id and wm.user_id = (select auth.uid()) and wm.role in ('owner','admin','planner','editor'))
  and exists (select 1 from public.events e where e.id = event_websites.event_id and e.workspace_id = event_websites.workspace_id and e.archived_at is null)
);
revoke all on table public.event_websites from public, anon;
grant select, insert, update on table public.event_websites to authenticated;
create or replace function public.get_public_event_website(p_slug text)
returns table(slug text, content jsonb, published_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select ew.published_slug, ew.published_content, ew.published_at
  from public.event_websites ew join public.events e on e.id = ew.event_id
  where ew.published_slug = p_slug and ew.status = 'published'
    and ew.published_content is not null and e.archived_at is null
  limit 1;
$$;
revoke all on function public.get_public_event_website(text) from public;
grant execute on function public.get_public_event_website(text) to anon, authenticated;
