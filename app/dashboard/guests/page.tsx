"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatEventDate, readDemoEvents, type DemoEvent } from "@/lib/demo-events";

export default function GuestEventsPage() {
  const [events, setEvents] = useState<DemoEvent[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { setEvents(readDemoEvents()); setReady(true); }, []);
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">PEOPLE AT THE HEART OF EVERY EVENT</div><h1>Guest <em>lists.</em></h1><p>Choose an event to view its separate sample guest roster.</p></div><Link className="dash-button" href="/dashboard/events">View my events →</Link></div>
    <div className="people-preview-alert"><span>ⓘ</span><p><strong>Local preview only.</strong> Each event has its own fictional sample roster in this browser. No real guest contact details are collected.</p></div>
    {!ready ? <div className="empty-state">Loading events…</div> : events.length === 0 ? <div className="empty-state"><h3>Create an event first</h3><p>Your event-specific guest list will appear here.</p><Link className="dash-button" href="/dashboard/events/new">Create an event →</Link></div> : <div className="people-event-grid">{events.map((event) => <article key={event.id}><small>{event.kind.toUpperCase()} · LOCAL DRAFT</small><h2>{event.name}</h2><p>{formatEventDate(event.date)} · {event.venue || "Venue to be decided"}</p><Link href={"/dashboard/events/" + encodeURIComponent(event.id) + "/people?tab=guests"}>Open guest list →</Link></article>)}</div>}
  </div>;
}
