import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";

export default async function InvitationEventsPage() {
  const events = await listCurrentEvents();
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">A THOUGHTFUL WAY TO INVITE</div><h1>Event <em>invitations.</em></h1><p>Choose an event to review the current secure invitation rollout status.</p></div><Link className="dash-button" href="/dashboard/events">View my events →</Link></div>
    <div className="people-preview-alert"><span>🔒</span><p><strong>Not yet active.</strong> Live invitation tokens, public guest access, email delivery, and RSVP writes remain disabled until recipient-scoped security is complete.</p></div>
    {events.length === 0 ? <div className="empty-state"><h3>Create an event first</h3><p>Invitation previews will be organized under each cloud event.</p><Link className="dash-button" href="/dashboard/events/new">Create an event →</Link></div> :
      <div className="people-event-grid">{events.map((event) => <article key={event.id}><small>{eventKindLabel(event.kind).toUpperCase()} · CLOUD EVENT</small><h2>{event.title}</h2><p>{formatEventDate(event.event_date)} · {event.venue || "Venue to be decided"}</p><Link href={"/dashboard/events/" + encodeURIComponent(event.id) + "/people?tab=invitations"}>Review invitation security gate →</Link></article>)}</div>}
  </div>;
}
