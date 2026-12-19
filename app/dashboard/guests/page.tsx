import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";

export default async function GuestEventsPage() {
  const events = await listCurrentEvents();
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">PEOPLE AT THE HEART OF EVERY EVENT</div><h1>Guest <em>lists.</em></h1><p>Choose an event to manage its private, cloud-saved guest directory and households.</p></div><Link className="dash-button" href="/dashboard/events">View my events →</Link></div>
    <div className="people-preview-alert people-private-alert"><span>⌑</span><p><strong>Private records.</strong> Guest details are stored per event and are visible only to workspace owners, admins, planners, and editors. Invitation links and RSVP collection are not active yet.</p></div>
    {events.length === 0 ? <div className="empty-state"><h3>Create an event first</h3><p>Your event-specific guest preview will appear here.</p><Link className="dash-button" href="/dashboard/events/new">Create an event →</Link></div> :
      <div className="people-event-grid">{events.map((event) => <article key={event.id}><small>{eventKindLabel(event.kind).toUpperCase()} · CLOUD EVENT</small><h2>{event.title}</h2><p>{formatEventDate(event.event_date)} · {event.venue || "Venue to be decided"}</p><Link href={"/dashboard/events/" + encodeURIComponent(event.id) + "/people?tab=guests"}>Manage guest directory →</Link></article>)}</div>}
  </div>;
}
