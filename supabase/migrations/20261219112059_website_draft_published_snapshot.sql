alter table public.event_websites drop constraint if exists event_websites_published_consistency;
alter table public.event_websites add constraint event_websites_published_consistency check (
  status = 'draft'
  or (published_content is not null and published_slug is not null and published_at is not null)
);
