"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createEventAction, type EventActionState } from "../../actions";
import type { EventKind } from "@/lib/supabase/types";

export function EventCreateForm() {
  const router = useRouter();
  const [kind, setKind] = useState<EventKind>("wedding");
  const [state, formAction, pending] = useActionState(createEventAction, {});
  useEffect(() => {
    if (state.eventId) router.push("/dashboard/events/" + encodeURIComponent(state.eventId));
  }, [router, state.eventId]);

  return <form className="event-form" action={formAction}>
    <div className="form-intro"><span>01</span><div><h2>Tell us about your event</h2><p>These details help personalize your planning space.</p></div></div>
    <label htmlFor="event-name">Event name <small>REQUIRED</small></label>
    <input id="event-name" name="name" placeholder="e.g. Jamie & Alex's Wedding" maxLength={160} required minLength={2}/>
    <label htmlFor="event-kind">What are you celebrating? <small>REQUIRED</small></label>
    <select id="event-kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
      <option value="wedding">Wedding</option><option value="birthday">Birthday</option><option value="corporate">Corporate event</option><option value="social">Social gathering</option><option value="conference">Conference</option><option value="other">Other celebration</option>
    </select>
    <div className="form-columns"><div><label htmlFor="event-date">Event date <small>OPTIONAL</small></label><input id="event-date" name="date" type="date"/></div><div><label htmlFor="event-venue">Venue or location <small>OPTIONAL</small></label><input id="event-venue" name="venue" placeholder="Add a venue or city" maxLength={120}/></div></div>
    {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
    <div className="form-submit"><button className="dash-button" type="submit" disabled={pending}>{pending ? "Saving…" : "Create event →"}</button><small>Private to your account</small></div>
  </form>;
}
