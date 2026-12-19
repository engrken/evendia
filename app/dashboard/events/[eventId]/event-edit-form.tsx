"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateEventAction } from "../../actions";
import type { EventRecord } from "@/lib/supabase/types";

export function EventEditForm({ event }: { event: EventRecord }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(updateEventAction, {});
  useEffect(() => {
    if (state.message) router.refresh();
  }, [router, state.message]);

  return <form className="event-edit-panel" action={formAction}>
    <input type="hidden" name="eventId" value={event.id}/>
    <label htmlFor="workspace-event-name">Event name</label>
    <input id="workspace-event-name" name="name" defaultValue={event.title} maxLength={160} required minLength={2}/>
    <div className="event-edit-columns">
      <div><label htmlFor="workspace-event-kind">Event type</label><select id="workspace-event-kind" name="kind" defaultValue={event.kind}><option value="wedding">Wedding</option><option value="birthday">Birthday</option><option value="corporate">Corporate event</option><option value="social">Social gathering</option><option value="conference">Conference</option><option value="other">Other celebration</option></select></div>
      <div><label htmlFor="workspace-event-date">Event date</label><input id="workspace-event-date" name="date" type="date" defaultValue={event.event_date ?? ""}/></div>
    </div>
    <label htmlFor="workspace-event-venue">Venue or location</label>
    <input id="workspace-event-venue" name="venue" defaultValue={event.venue ?? ""} maxLength={120} placeholder="Add a venue or city"/>
    {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
    {state.message ? <p className="event-workspace-message" role="status">{state.message}</p> : null}
    <div className="form-submit"><button className="dash-button" type="submit" disabled={pending}>{pending ? "Saving…" : "Save event details →"}</button></div>
  </form>;
}
