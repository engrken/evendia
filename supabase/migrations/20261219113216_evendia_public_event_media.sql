insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evendia-public-event-media',
  'evendia-public-event-media',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp']::text[]
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists evendia_public_event_media_insert on storage.objects;
create policy evendia_public_event_media_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'evendia-public-event-media'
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

drop policy if exists evendia_public_event_media_delete on storage.objects;
create policy evendia_public_event_media_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'evendia-public-event-media'
  and exists (
    select 1 from public.events e
    join public.workspace_members wm on wm.workspace_id = e.workspace_id
    where e.id::text = split_part(storage.objects.name, '/', 2)
      and e.workspace_id::text = split_part(storage.objects.name, '/', 1)
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin','planner','editor')
  )
);

comment on policy evendia_public_event_media_insert on storage.objects is
  'Only authorized event editors may copy a selected cover image into the public media bucket.';
comment on policy evendia_public_event_media_delete on storage.objects is
  'Only authorized event editors may remove public event media, including during event archival.';
