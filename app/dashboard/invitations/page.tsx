import Link from "next/link";
import { listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";

export default async function InvitationEventsPage() {
  const events = await listCurrentEvents();
  return <div className="dash-page">
    <div className="dash-heading"><div><div className="dash-eyebrow">A THOUGHTFUL WAY TO INVITE</div><h1>Event <em>invitations.</em></h1><p>Choose an event to create and manage private guest invitation links and review RSVP responses.</p></div><Link className="dash-button" href="/dashboard/events">View my events →</Link></div>
    <div className="people-preview-alert people-private-alert"><span>⌑</span><p><strong>Secure links are available.</strong> Invitation links are valid for 30 days and can be revoked. Copy and share each link yourself; automatic email delivery remains disabled until SMTP is verified.</p></div>
    {events.length === 0 ? <div className="empty-state"><h3>Create an event first</h3><p>Invitation previews will be organized under each cloud event.</p><Link className="dash-button" href="/dashboard/events/new">Create an event →</Link></div> :
      <div className="people-event-grid">{events.map((event) => <article key={event.id}><small>{eventKindLabel(event.kind).toUpperCase()} · CLOUD EVENT</small><h2>{event.title}</h2><p>{formatEventDate(event.event_date)} · {event.venue || "Venue to be decided"}</p><Link href={"/dashboard/events/" + encodeURIComponent(event.id) + "/people?tab=invitations"}>Manage invitations and RSVP →</Link></article>)}</div>}
  </div>;
}
