import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";
import { EventLifecycleForm } from "./event-lifecycle-form";

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const showingArchived = view === "archived";
  const [activeEvents, archivedEvents] = await Promise.all([
    listCurrentEvents(false),
    listCurrentEvents(true),
  ]);
  const events = showingArchived ? archivedEvents : activeEvents;

  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">YOUR CELEBRATIONS, ALL TOGETHER</div><h1>My <em>events.</em></h1><p>Keep each celebration organized in its own private space.</p></div><Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link></div>
    <div className="events-toolbar">
      <strong>{events.length} <small>{showingArchived ? "archived events" : (events.length === 1 ? "active event" : "active events")}</small></strong>
      <nav className="events-view-tabs" aria-label="Event status">
        <Link href="/dashboard/events" className={!showingArchived ? "active" : ""}>Active <span>{activeEvents.length}</span></Link>
        <Link href="/dashboard/events?view=archived" className={showingArchived ? "active" : ""}>Archived <span>{archivedEvents.length}</span></Link>
      </nav>
      <span>● CLOUD-SAVED</span>
    </div>
    {events.length === 0 ? <div className="empty-state events-empty"><span>✳</span><h3>{showingArchived ? "No archived events." : "No events yet."}</h3><p>{showingArchived ? "Events you archive will be kept here. You can restore them whenever you need." : "Create your first event and give your plans a place to come together."}</p>{showingArchived ? <Link className="dash-outline-button" href="/dashboard/events">View active events</Link> : <Link className="dash-button" href="/dashboard/events/new">＋ Create your first event</Link>}</div> :
      <div className="event-grid">{events.map((event) => <article className="event-card" key={event.id}>
        <Link className="event-card-link" href={"/dashboard/events/" + encodeURIComponent(event.id)} aria-label={"Open workspace for " + event.title}>
          <div className={"event-card-art art-" + event.kind}><span>{event.kind === "wedding" ? "♡" : event.kind === "birthday" ? "✳" : event.kind === "conference" ? "✦" : "◇"}</span><small>{eventKindLabel(event.kind).toUpperCase()}</small></div>
          <div className="event-card-copy">
            <div className="event-meta"><span>{showingArchived ? "ARCHIVED" : event.status.toUpperCase()}</span><span>{formatEventDate(event.event_date)}</span></div>
            <h2>{event.title}</h2><p>{event.venue || "Venue to be decided"}</p>
            <footer><span>{showingArchived && event.archived_at ? "Archived " + new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(event.archived_at)) : "Saved to your account"}</span><b>Open workspace ↗</b></footer>
          </div>
        </Link>
        {showingArchived ? <div className="event-card-lifecycle"><EventLifecycleForm eventId={event.id} archived/><span>Archived items stay private and can be restored.</span></div> : null}
      </article>)}</div>
    }
  </div>;
}
