alter table public.event_seating_change_batches
  drop constraint if exists event_seating_change_batches_state_check;

comment on column public.event_seating_change_batches.undone_at is
  'When the batch was last undone; retained when its redo branch is discarded.';
comment on column public.event_seating_change_batches.discarded_at is
  'Set when a newer edit makes this undone batch unavailable for redo.';
