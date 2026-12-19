"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { archiveEventAction, restoreEventAction } from "../actions";

export function EventLifecycleForm({ eventId, archived = false }: { eventId: string; archived?: boolean }) {
  const router = useRouter();
  const action = archived ? restoreEventAction : archiveEventAction;
  const [state, formAction, pending] = useActionState(action, {});

  useEffect(() => {
    if (state.message) router.refresh();
  }, [router, state.message]);

  return <form
    className="event-lifecycle-form"
    action={formAction}
    onSubmit={(submission) => {
      if (!archived && !window.confirm("Archive this event? Its details will remain saved and can be restored later.")) {
        submission.preventDefault();
      }
    }}
  >
    <input type="hidden" name="eventId" value={eventId}/>
    <button className={archived ? "event-restore-button" : "event-archive-button"} type="submit" disabled={pending}>
      {pending ? (archived ? "Restoring…" : "Archiving…") : (archived ? "Restore event" : "Confirm archive")}
    </button>
    {state.error ? <p className="event-lifecycle-error" role="alert">{state.error}</p> : null}
    {state.message ? <p className="event-lifecycle-message" role="status">{state.message}</p> : null}
  </form>;
}
