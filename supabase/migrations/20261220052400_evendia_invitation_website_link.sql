create or replace function private.get_public_event_invitation_impl(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;

  select jsonb_build_object(
    'event', jsonb_build_object(
      'title', e.title,
      'event_date', e.event_date,
      'venue', e.venue,
      'website_slug', ew.published_slug
    ),
    'guest', jsonb_build_object(
      'first_name', g.first_name,
      'last_name', g.last_name,
      'guest_type', g.guest_type,
      'plus_one_allowed', g.plus_one_allowed
    ),
    'expires_at', i.expires_at,
    'rsvp', case when r.id is null then null else jsonb_build_object(
      'response', r.response,
      'plus_one_attending', r.plus_one_attending,
      'responded_at', r.responded_at
    ) end
  )
  into v_result
  from public.event_invitations i
  join public.event_guests g
    on g.id = i.guest_id and g.event_id = i.event_id and g.workspace_id = i.workspace_id
  join public.events e
    on e.id = i.event_id and e.workspace_id = i.workspace_id
  left join public.event_guest_rsvps r
    on r.guest_id = g.id and r.event_id = e.id and r.workspace_id = e.workspace_id
  left join public.event_websites ew
    on ew.event_id = e.id
    and ew.workspace_id = e.workspace_id
    and ew.status = 'published'
    and ew.published_slug is not null
    and ew.published_content is not null
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and i.revoked_at is null
    and i.expires_at > now()
    and g.archived_at is null
    and e.archived_at is null
  limit 1;

  return v_result;
end;
$$;
