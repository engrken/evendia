-- Evendia restore-only managed-object configuration.
-- Apply ONLY to a fresh recovery Supabase project after roles.sql, schema.sql and data.sql
-- have been restored, and before opening the recovered project to application traffic.
-- Run as the postgres database role.
--
-- This file does not replay application migrations or modify application rows. It recreates
-- Evendia's custom trigger on auth.users, the three Storage bucket configurations, and the
-- eight storage.objects policies attached to Supabase-managed schemas.
-- Storage object bytes are restored separately with supabase storage cp.

begin;

do $guard$
begin
  if current_user <> 'postgres' then
    raise exception 'Run this recovery helper as the postgres database role';
  end if;
end;
$guard$;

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
create trigger on_auth_user_created_evendia
after insert on auth.users
for each row execute function public.handle_new_evendia_user();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('evendia-event-media', 'evendia-event-media', false, 5242880,
    array['image/jpeg','image/png','image/webp']::text[]),
  ('evendia-public-event-media', 'evendia-public-event-media', true, 5242880,
    array['image/jpeg','image/png','image/webp']::text[]),
  ('evendia-business-verification', 'Evendia business verification', false, 10485760,
    array['application/pdf','image/jpeg','image/png']::text[])
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists evendia_event_media_select on storage.objects;
create policy evendia_event_media_select
on storage.objects for select to authenticated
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
on storage.objects for insert to authenticated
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
on storage.objects for delete to authenticated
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

-- The public bucket is intentional: only explicit host-consented cover copies are placed there.
-- Public reads are provided by the public bucket flag; uploads/deletes remain workspace-scoped.
drop policy if exists evendia_public_event_media_insert on storage.objects;
create policy evendia_public_event_media_insert
on storage.objects for insert to authenticated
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
on storage.objects for delete to authenticated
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

drop policy if exists evendia_business_verification_upload on storage.objects;
create policy evendia_business_verification_upload
on storage.objects for insert to authenticated
with check (
  bucket_id = 'evendia-business-verification'
  and private_workspace_verify.can_upload_object(name)
);

drop policy if exists evendia_business_verification_read on storage.objects;
create policy evendia_business_verification_read
on storage.objects for select to authenticated
using (
  bucket_id = 'evendia-business-verification'
  and private_workspace_verify.can_read_object(name)
);

drop policy if exists evendia_business_verification_delete on storage.objects;
create policy evendia_business_verification_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'evendia-business-verification'
  and private_workspace_verify.can_delete_object(name)
);

commit;
