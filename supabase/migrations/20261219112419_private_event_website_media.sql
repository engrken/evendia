insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evendia-event-media',
  'evendia-event-media',
  false,
  5242880,
  array['image/jpeg','image/png','image/webp']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

alter table public.event_websites
  add column if not exists cover_image_path text;

comment on column public.event_websites.cover_image_path is
  'Private object path for the organizer-only website cover image. Never copied into the published public content snapshot.';

drop policy if exists evendia_event_media_select on storage.objects;
create policy evendia_event_media_select
on storage.objects
for select to authenticated
using (
  bucket_id = 'evendia-event-media'
  and exists (
    select 1 from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id::text = split_part(storage.objects.name, '/', 2)
      and e.workspace_id::text = split_part(storage.objects.name, '/', 1)
      and e.archived_at is null
      and wm.user_id = (select auth.uid())
  )
);

drop policy if exists evendia_event_media_insert on storage.objects;
create policy evendia_event_media_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'evendia-event-media'
  and exists (
    select 1 from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id::text = split_part(storage.objects.name, '/', 2)
      and e.workspace_id::text = split_part(storage.objects.name, '/', 1)
      and e.archived_at is null
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

drop policy if exists evendia_event_media_delete on storage.objects;
create policy evendia_event_media_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'evendia-event-media'
  and exists (
    select 1 from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id::text = split_part(storage.objects.name, '/', 2)
      and e.workspace_id::text = split_part(storage.objects.name, '/', 1)
      and e.archived_at is null
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);
