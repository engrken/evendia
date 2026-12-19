"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatEventDate, readDemoEvents, type DemoEvent } from "@/lib/demo-events";

export default function OrganizerOverviewPage() {
  const [events, setEvents] = useState<DemoEvent[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { setEvents(readDemoEvents()); setReady(true); }, []);
  const upcoming = events.filter((event) => !event.date || new Date(event.date + "T23:59:59") >= new Date()).sort((a,b) => a.date.localeCompare(b.date));

  return <div className="dash-page">
    <div className="dash-heading">
      <div><div className="dash-eyebrow">YOUR SPACE TO BRING IT ALL TOGETHER</div><h1>Good things are <em>taking shape.</em></h1><p>Welcome to your Evendia workspace. Start with an event and build from there.</p></div>
      <Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link>
    </div>
    <section className="welcome-panel">
      <div className="welcome-copy"><span>A NOTE FROM EVENDIA</span><h2>Every gathering<br/><em>starts somewhere.</em></h2><p>Bring your event details, people, and plans into one thoughtful space. Your first step is creating an event.</p><Link href="/dashboard/events/new">Create your first event <b>→</b></Link></div>
      <div className="welcome-art" aria-hidden="true"><div className="art-sun"/><div className="art-flower">✳</div><div className="art-line"/></div>
    </section>

    <div className="section-heading-row"><div><span className="dash-eyebrow">YOUR EVENTS</span><h2>Event overview</h2></div><Link href="/dashboard/events">View all events →</Link></div>
    <div className="stat-grid">
      <article><span>✳</span><div><small>Events created</small><strong>{ready ? events.length : "—"}</strong></div></article>
      <article><span>◷</span><div><small>Upcoming events</small><strong>{ready ? upcoming.length : "—"}</strong></div></article>
      <article><span>♡</span><div><small>Guest responses</small><strong>—</strong><em>Guest management is next</em></div></article>
    </div>

    <div className="section-heading-row upcoming-heading"><div><span className="dash-eyebrow">WHAT'S ON YOUR CALENDAR</span><h2>Coming up</h2></div></div>
    {!ready ? <div className="empty-state"><h3>Preparing your workspace</h3><p>Loading events saved in this browser.</p></div> :
      upcoming.length === 0 ? <div className="empty-state"><span>✧</span><h3>Your next celebration starts here.</h3><p>Create an event to begin organizing the details. This preview keeps its sample records in this browser only.</p><Link className="dash-outline-button" href="/dashboard/events/new">Create an event →</Link></div> :
      <div className="upcoming-list">{upcoming.slice(0,3).map((event) => <Link className="upcoming-event-link" href={"/dashboard/events/" + encodeURIComponent(event.id)} key={event.id}><article><div className="date-tile"><b>{event.date ? new Date(event.date + "T12:00:00").getDate() : "—"}</b><span>{event.date ? new Intl.DateTimeFormat("en",{month:"short"}).format(new Date(event.date + "T12:00:00")) : "TBD"}</span></div><div><small>{event.kind.toUpperCase()}</small><h3>{event.name}</h3><p>{event.venue || "Venue not set"} · {formatEventDate(event.date)}</p></div><span className="draft-badge">LOCAL DRAFT</span></article></Link>)}</div>
    }
    <div className="roadmap-banner"><span>✦</span><div><strong>What's coming next</strong><p>Guest management, invitations, RSVP collection, and the visual seating planner are in the product roadmap.</p></div><Link href="/dashboard/seating">Seating planner roadmap →</Link></div>
  </div>;
}
