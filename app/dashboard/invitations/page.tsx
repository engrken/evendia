"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatEventDate, readDemoEvents, type DemoEvent } from "@/lib/demo-events";

export default function InvitationEventsPage() {
  const [events, setEvents] = useState<DemoEvent[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { setEvents(readDemoEvents()); setReady(true); }, []);
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">A THOUGHTFUL WAY TO INVITE</div><h1>Event <em>invitations.</em></h1><p>Choose an event to review its individual guest invitation previews and sample RSVP progress.</p></div><Link className="dash-button" href="/dashboard/events">View my events →</Link></div>
    <div className="people-preview-alert"><span>ⓘ</span><p><strong>Preview only.</strong> Invitation previews use fictional guests and browser-local RSVP simulations. Nothing is emailed or publicly issued.</p></div>
    {!ready ? <div className="empty-state">Loading events…</div> : events.length === 0 ? <div className="empty-state"><h3>Create an event first</h3><p>Invitation previews will be organized under each event.</p><Link className="dash-button" href="/dashboard/events/new">Create an event →</Link></div> : <div className="people-event-grid">{events.map((event) => <article key={event.id}><small>{event.kind.toUpperCase()} · LOCAL DRAFT</small><h2>{event.name}</h2><p>{formatEventDate(event.date)} · {event.venue || "Venue to be decided"}</p><Link href={"/dashboard/events/" + encodeURIComponent(event.id) + "/people?tab=invitations"}>Manage invitation previews →</Link></article>)}</div>}
  </div>;
}
