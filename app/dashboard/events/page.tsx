"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { eventKindLabel, formatEventDate, readDemoEvents, type DemoEvent } from "@/lib/demo-events";

export default function EventsPage() {
  const [events, setEvents] = useState<DemoEvent[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { setEvents(readDemoEvents()); setReady(true); }, []);
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">YOUR CELEBRATIONS, ALL TOGETHER</div><h1>My <em>events.</em></h1><p>Keep each celebration organized in its own space.</p></div><Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link></div>
    <div className="events-toolbar"><strong>{ready ? events.length : "—"} <small>{events.length === 1 ? "event in this browser" : "events in this browser"}</small></strong><span>● LOCAL PREVIEW DATA</span></div>
    {!ready ? <div className="empty-state">Loading your events…</div> : events.length === 0 ?
      <div className="empty-state events-empty"><span>✳</span><h3>No events yet.</h3><p>Create your first event and give your plans a place to come together.</p><Link className="dash-button" href="/dashboard/events/new">＋ Create your first event</Link></div> :
      <div className="event-grid">{events.map((event) => <Link className="event-card event-card-link" key={event.id} href={"/dashboard/events/" + encodeURIComponent(event.id)} aria-label={"Open workspace for " + event.name}>
        <div className={"event-card-art art-" + event.kind}><span>{event.kind === "wedding" ? "♡" : event.kind === "birthday" ? "✳" : event.kind === "graduation" ? "✦" : "◇"}</span><small>{eventKindLabel(event.kind).toUpperCase()}</small></div>
        <div className="event-card-copy"><div className="event-meta"><span>LOCAL DRAFT</span><span>{formatEventDate(event.date)}</span></div><h2>{event.name}</h2><p>{event.venue || "Venue to be decided"}</p><footer><span>Created in this browser</span><b>Open workspace ↗</b></footer></div>
      </Link>)}</div>
    }
  </div>;
}
