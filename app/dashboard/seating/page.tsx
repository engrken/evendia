import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";

export default async function SeatingPlannerIndexPage() {
  const events = await listCurrentEvents(false);
  return <div className="dash-page seating-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">EVENT-BY-EVENT PLANNING</div><h1>Seating <em>planner.</em></h1><p>Choose an event to manage its rooms, tables, and guest assignments.</p></div><Link className="dash-outline-button" href="/dashboard/events">My events →</Link></div>
    {events.length ? <div className="seating-event-grid">{events.map(event=><article key={event.id}>
      <div className={"event-card-art art-"+event.kind}><span>{event.kind==="wedding"?"♡":event.kind==="birthday"?"✳":event.kind==="conference"?"✦":"◇"}</span><small>{eventKindLabel(event.kind).toUpperCase()}</small></div>
      <div><small>{formatEventDate(event.event_date)}</small><h2>{event.title}</h2><p>{event.venue||"Venue to be decided"}</p>
        <Link href={"/dashboard/events/"+encodeURIComponent(event.id)+"/seating"}>Open event seating →</Link>
      </div>
    </article>)}</div> : <div className="empty-state events-empty"><span>▦</span><h3>Create an event first.</h3><p>Your seating charts belong to a specific event, so its guest list, RSVP responses, and table assignments stay together.</p><Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link></div>}
  </div>;
}
