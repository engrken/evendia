alter table public.events
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references auth.users(id) on delete set null;

comment on column public.events.archived_at is
  'When the event was soft-archived. Archived events remain stored and can be restored by an authorized workspace member.';

comment on column public.events.archived_by is
  'Authenticated workspace member who archived the event. This is cleared when the event is restored.';
