create or replace function private.get_public_event_website_impl(p_slug text)
returns table(slug text, content jsonb, published_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select ew.published_slug, ew.published_content, ew.published_at
  from public.event_websites ew
  join public.events e on e.id = ew.event_id
  where ew.published_slug = p_slug
    and ew.status = 'published'
    and ew.published_content is not null
    and e.archived_at is null
  limit 1;
$$;
revoke all on function private.get_public_event_website_impl(text) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_public_event_website_impl(text) to anon, authenticated;

create or replace function public.get_public_event_website(p_slug text)
returns table(slug text, content jsonb, published_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select * from private.get_public_event_website_impl(p_slug);
$$;
revoke all on function public.get_public_event_website(text) from public;
grant execute on function public.get_public_event_website(text) to anon, authenticated;
