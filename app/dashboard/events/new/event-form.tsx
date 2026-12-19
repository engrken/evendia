"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { addDemoEvent, type EventKind } from "@/lib/demo-events";

export function EventCreateForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<EventKind>("wedding");
  const [date, setDate] = useState("");
  const [venue, setVenue] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = name.trim();
    if (title.length < 2) { setError("Give your event a name with at least two characters."); return; }
    if (date && Number.isNaN(new Date(date + "T12:00:00").getTime())) { setError("Please choose a valid date."); return; }
    setError("");
    const created = addDemoEvent({ name: title, kind, date, venue: venue.trim() });
    router.push("/dashboard/events/" + encodeURIComponent(created.id));
  }

  return <form className="event-form" onSubmit={submit}>
    <div className="form-intro"><span>01</span><div><h2>Tell us about your event</h2><p>These details help personalize your planning space.</p></div></div>
    <label htmlFor="event-name">Event name <small>REQUIRED</small></label>
    <input id="event-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jamie & Alex's Wedding" maxLength={90} required/>
    <label htmlFor="event-kind">What are you celebrating? <small>REQUIRED</small></label>
    <select id="event-kind" value={kind} onChange={(e) => setKind(e.target.value as EventKind)}><option value="wedding">Wedding</option><option value="birthday">Birthday</option><option value="graduation">Graduation</option><option value="corporate">Corporate event</option><option value="other">Other celebration</option></select>
    <div className="form-columns"><div><label htmlFor="event-date">Event date <small>OPTIONAL</small></label><input id="event-date" type="date" value={date} onChange={(e) => setDate(e.target.value)}/></div><div><label htmlFor="event-venue">Venue or location <small>OPTIONAL</small></label><input id="event-venue" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Add a venue or city" maxLength={120}/></div></div>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    <div className="form-submit"><button className="dash-button" type="submit">Create preview event →</button><small>Saved on this device only</small></div>
  </form>;
}
