import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";

export default async function GuestEventsPage() {
  const events = await listCurrentEvents();
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">PEOPLE AT THE HEART OF EVERY EVENT</div><h1>Guest <em>lists.</em></h1><p>Choose one of your cloud-saved events to explore its sample guest roster.</p></div><Link className="dash-button" href="/dashboard/events">View my events →</Link></div>
    <div className="people-preview-alert"><span>ⓘ</span><p><strong>Preview only.</strong> Event details are account-backed. Guest names and sample RSVPs are fictional data stored only in this browser. Real guest contact details are not collected.</p></div>
    {events.length === 0 ? <div className="empty-state"><h3>Create an event first</h3><p>Your event-specific guest preview will appear here.</p><Link className="dash-button" href="/dashboard/events/new">Create an event →</Link></div> :
      <div className="people-event-grid">{events.map((event) => <article key={event.id}><small>{eventKindLabel(event.kind).toUpperCase()} · CLOUD EVENT</small><h2>{event.title}</h2><p>{formatEventDate(event.event_date)} · {event.venue || "Venue to be decided"}</p><Link href={"/dashboard/events/" + encodeURIComponent(event.id) + "/people?tab=guests"}>Open sample guest list →</Link></article>)}</div>}
  </div>;
}
