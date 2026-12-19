import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { formatEventDate } from "@/lib/supabase/types";

export default async function OrganizerOverviewPage() {
  const events = await listCurrentEvents();
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = events.filter((event) => !event.event_date || event.event_date >= today)
    .sort((a, b) => (a.event_date ?? "9999-12-31").localeCompare(b.event_date ?? "9999-12-31"));

  return <div className="dash-page">
    <div className="dash-heading">
      <div><div className="dash-eyebrow">YOUR SPACE TO BRING IT ALL TOGETHER</div><h1>Good things are <em>taking shape.</em></h1><p>Welcome to your private Evendia workspace. Start with an event and build from there.</p></div>
      <Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link>
    </div>
    <section className="welcome-panel">
      <div className="welcome-copy"><span>A NOTE FROM EVENDIA</span><h2>Every gathering<br/><em>starts somewhere.</em></h2><p>Bring your event details and plans into one thoughtful space. Your event records are now saved to your account.</p><Link href="/dashboard/events/new">Create your first event <b>→</b></Link></div>
      <div className="welcome-art" aria-hidden="true"><div className="art-sun"/><div className="art-flower">✳</div><div className="art-line"/></div>
    </section>
    <div className="section-heading-row"><div><span className="dash-eyebrow">YOUR EVENTS</span><h2>Event overview</h2></div><Link href="/dashboard/events">View all events →</Link></div>
    <div className="stat-grid">
      <article><span>✳</span><div><small>Events created</small><strong>{events.length}</strong></div></article>
      <article><span>◷</span><div><small>Upcoming events</small><strong>{upcoming.length}</strong></div></article>
      <article><span>♡</span><div><small>Guest responses</small><strong>—</strong><em>Guest management is in preview</em></div></article>
    </div>
    <div className="section-heading-row upcoming-heading"><div><span className="dash-eyebrow">WHAT'S ON YOUR CALENDAR</span><h2>Coming up</h2></div></div>
    {upcoming.length === 0 ? <div className="empty-state"><span>✧</span><h3>Your next celebration starts here.</h3><p>Create an event to begin organizing the details. Your event is saved privately to your Evendia account.</p><Link className="dash-outline-button" href="/dashboard/events/new">Create an event →</Link></div> :
      <div className="upcoming-list">{upcoming.slice(0,3).map((event) => <Link className="upcoming-event-link" href={"/dashboard/events/" + encodeURIComponent(event.id)} key={event.id}><article><div className="date-tile"><b>{event.event_date ? new Date(event.event_date + "T12:00:00").getDate() : "—"}</b><span>{event.event_date ? new Intl.DateTimeFormat("en",{month:"short"}).format(new Date(event.event_date + "T12:00:00")) : "TBD"}</span></div><div><small>{event.kind.toUpperCase()}</small><h3>{event.title}</h3><p>{event.venue || "Venue not set"} · {formatEventDate(event.event_date)}</p></div><span className="draft-badge">PRIVATE</span></article></Link>)}</div>
    }
    <div className="roadmap-banner"><span>✦</span><div><strong>What's coming next</strong><p>Guest management, invitations, RSVP collection, and the visual seating planner are being connected to your event records.</p></div><Link href="/dashboard/seating">Seating planner preview →</Link></div>
  </div>;
}
