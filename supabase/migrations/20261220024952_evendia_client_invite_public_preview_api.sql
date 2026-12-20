-- Expose only the narrow, token-scoped client invite preview helper to anonymous callers.
-- Keep the general private schema closed to anon; only this dedicated helper can be executed.

create schema if not exists private_client_api;
revoke all on schema private_client_api from public, anon, authenticated;
grant usage on schema private_client_api to anon, authenticated;

create or replace function private_client_api.preview_event_client_invite(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_preview jsonb;
begin
  if p_token is null or char_length(p_token) <> 43 then
    return null;
  end if;

  select jsonb_build_object(
    'event_id', e.id,
    'event_title', e.title,
    'event_kind', e.kind,
    'event_date', e.event_date,
    'venue', e.venue,
    'expires_at', i.expires_at
  )
  into v_preview
  from public.event_client_invites i
  join public.events e on e.id = i.event_id
  where i.token_hash = digest(convert_to(p_token, 'UTF8'), 'sha256')
    and i.status = 'pending'
    and i.expires_at > now()
    and e.archived_at is null;

  return v_preview;
end;
$$;
revoke all on function private_client_api.preview_event_client_invite(text) from public;
grant execute on function private_client_api.preview_event_client_invite(text) to anon, authenticated;

revoke execute on function private.preview_event_client_invite(text) from anon;
grant execute on function private.preview_event_client_invite(text) to authenticated;

create or replace function public.preview_event_client_invite(p_token text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private_client_api.preview_event_client_invite(p_token);
$$;
revoke all on function public.preview_event_client_invite(text) from public, anon, authenticated;
grant execute on function public.preview_event_client_invite(text) to anon, authenticated;
