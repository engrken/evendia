"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { eventKindLabel, formatEventDate, readDemoEvents, updateDemoEvent, type DemoEvent, type EventKind } from "@/lib/demo-events";

type EventDraft = Pick<DemoEvent, "name" | "kind" | "date" | "venue">;

const modules = (eventId: string) => [
  { title: "Guest list", description: "Manage this event's separate fictional sample guest roster.", href: "/dashboard/events/" + encodeURIComponent(eventId) + "/people?tab=guests", icon: "♡", label: "Open event guest list" },
  { title: "Invitations", description: "Open individual invitation previews and simulate guest RSVP responses.", href: "/dashboard/events/" + encodeURIComponent(eventId) + "/people?tab=invitations", icon: "✉", label: "Open event invitations" },
  { title: "Seating planner", description: "Try table layouts, capacity settings, and sample guest assignments.", href: "/dashboard/seating", icon: "▦", label: "Open seating preview" },
  { title: "Games & activities", description: "See the planned Evendia and GatherPlay event-day experience.", href: "/dashboard/games", icon: "✦", label: "Explore planned games" },
];

export default function EventWorkspacePage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const [eventItem, setEventItem] = useState<DemoEvent | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EventDraft>({ name: "", kind: "wedding", date: "", venue: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const match = readDemoEvents().find((event) => event.id === eventId) ?? null;
    setEventItem(match);
    setLoaded(true);
  }, [eventId]);

  function beginEditing() {
    if (!eventItem) return;
    setDraft({ name: eventItem.name, kind: eventItem.kind, date: eventItem.date, venue: eventItem.venue });
    setError("");
    setEditing(true);
  }

  function saveDetails(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!eventItem) return;
    const name = draft.name.trim();
    if (name.length < 2) { setError("Event name must contain at least two characters."); return; }
    if (draft.date && Number.isNaN(new Date(draft.date + "T12:00:00").getTime())) { setError("Choose a valid event date."); return; }
    const updated = updateDemoEvent(eventItem.id, { ...draft, name });
    if (!updated) { setError("The browser could not save this change. Check local storage availability and try again."); return; }
    setEventItem(updated);
    setEditing(false);
    setError("");
    setMessage("Event details saved in this browser.");
  }

  if (!loaded) {
    return <div className="dash-page"><div className="empty-state"><h3>Opening your event workspace…</h3><p>Loading event details saved in this browser.</p></div></div>;
  }

  if (!eventItem) {
    return <div className="dash-page"><div className="back-row"><Link href="/dashboard/events">← Back to my events</Link><span>EVENT WORKSPACE</span></div><div className="empty-state events-empty"><span>✧</span><h3>This event is not available in this browser.</h3><p>Event drafts are stored locally. Open the workspace on the browser where this event was created, or create a new event here.</p><Link className="dash-button" href="/dashboard/events">View my events →</Link></div></div>;
  }

  return <div className="dash-page event-workspace-page">
    <div className="back-row"><Link href="/dashboard/events">← Back to my events</Link><span>EVENT WORKSPACE · LOCAL DRAFT</span></div>
    <section className="event-workspace-hero">
      <div className={"event-workspace-art art-" + eventItem.kind}><span>{eventItem.kind === "wedding" ? "♡" : eventItem.kind === "birthday" ? "✳" : eventItem.kind === "graduation" ? "✦" : "◇"}</span><small>{eventKindLabel(eventItem.kind).toUpperCase()}</small></div>
      <div className="event-workspace-intro">
        <div className="event-workspace-kicker"><span>YOUR CELEBRATION</span><b>LOCAL DRAFT</b></div>
        <h1>{eventItem.name}</h1>
        <p>{formatEventDate(eventItem.date)} <span>·</span> {eventItem.venue || "Venue to be decided"}</p>
        <button type="button" className="dash-outline-button" onClick={beginEditing}>Edit event details</button>
      </div>
    </section>

    {message ? <p className="event-workspace-message" role="status">{message}</p> : null}

    {editing ? <form className="event-edit-panel" onSubmit={saveDetails}>
      <div className="event-edit-heading"><div><span className="dash-eyebrow">EVENT SETTINGS</span><h2>Update your event</h2></div><button type="button" className="event-edit-cancel" onClick={() => { setEditing(false); setError(""); }}>Cancel</button></div>
      <label htmlFor="workspace-event-name">Event name</label>
      <input id="workspace-event-name" value={draft.name} onChange={(e) => setDraft((current) => ({ ...current, name: e.target.value }))} maxLength={90} required/>
      <div className="event-edit-columns">
        <div><label htmlFor="workspace-event-kind">Event type</label><select id="workspace-event-kind" value={draft.kind} onChange={(e) => setDraft((current) => ({ ...current, kind: e.target.value as EventKind }))}><option value="wedding">Wedding</option><option value="birthday">Birthday</option><option value="graduation">Graduation</option><option value="corporate">Corporate event</option><option value="other">Other celebration</option></select></div>
        <div><label htmlFor="workspace-event-date">Event date</label><input id="workspace-event-date" type="date" value={draft.date} onChange={(e) => setDraft((current) => ({ ...current, date: e.target.value }))}/></div>
      </div>
      <label htmlFor="workspace-event-venue">Venue or location</label>
      <input id="workspace-event-venue" value={draft.venue} onChange={(e) => setDraft((current) => ({ ...current, venue: e.target.value }))} maxLength={120} placeholder="Add a venue or city"/>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="form-submit"><button className="dash-button" type="submit">Save event details →</button><small>Saved on this device only</small></div>
    </form> : null}

    <div className="event-workspace-section-heading"><div><span className="dash-eyebrow">YOUR EVENT, ONE HOME</span><h2>Planning workspace</h2><p>Guest and invitation previews are now separated by event in this browser. Seating and GatherPlay still open shared product previews.</p></div></div>
    <div className="event-workspace-module-grid">
      {modules(eventId).map((item) => <article className="event-workspace-module" key={item.title}>
        <span className="event-workspace-module-icon">{item.icon}</span><div><h3>{item.title}</h3><p>{item.description}</p><Link href={item.href}>{item.label} →</Link></div>
      </article>)}
    </div>
    <div className="event-workspace-privacy"><span>ⓘ</span><p><strong>Preview data only.</strong> This event and its sample guest roster are saved in this browser. Guest and invitation previews are scoped to this event here; seating and GatherPlay remain shared previews. No invitation is sent and no live game session is created.</p></div>
  </div>;
}
