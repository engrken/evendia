import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";

export default async function EventsPage() {
  const events = await listCurrentEvents();
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">YOUR CELEBRATIONS, ALL TOGETHER</div><h1>My <em>events.</em></h1><p>Keep each celebration organized in its own private space.</p></div><Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link></div>
    <div className="events-toolbar"><strong>{events.length} <small>{events.length === 1 ? "event in your workspace" : "events in your workspace"}</small></strong><span>● CLOUD-SAVED</span></div>
    {events.length === 0 ? <div className="empty-state events-empty"><span>✳</span><h3>No events yet.</h3><p>Create your first event and give your plans a place to come together.</p><Link className="dash-button" href="/dashboard/events/new">＋ Create your first event</Link></div> :
      <div className="event-grid">{events.map((event) => <Link className="event-card event-card-link" key={event.id} href={"/dashboard/events/" + encodeURIComponent(event.id)} aria-label={"Open workspace for " + event.title}>
        <div className={"event-card-art art-" + event.kind}><span>{event.kind === "wedding" ? "♡" : event.kind === "birthday" ? "✳" : event.kind === "conference" ? "✦" : "◇"}</span><small>{eventKindLabel(event.kind).toUpperCase()}</small></div>
        <div className="event-card-copy"><div className="event-meta"><span>{event.status.toUpperCase()}</span><span>{formatEventDate(event.event_date)}</span></div><h2>{event.title}</h2><p>{event.venue || "Venue to be decided"}</p><footer><span>Saved to your account</span><b>Open workspace ↗</b></footer></div>
      </Link>)}</div>
    }
  </div>;
}
