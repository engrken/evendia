import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentEvent } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";
import { EventEditForm } from "./event-edit-form";
import { EventLifecycleForm } from "../event-lifecycle-form";

export default async function EventWorkspacePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const event = await getCurrentEvent(eventId);
  if (!event) notFound();

  const peopleUrl = "/dashboard/events/" + encodeURIComponent(event.id) + "/people";
  const modules = [
    { title: "Guest list", description: "Explore an event-specific fictional guest roster while the secure cloud guest module is being completed.", href: peopleUrl + "?tab=guests", icon: "♡", label: "Open preview" },
    { title: "Invitations", description: "Preview the mobile guest invitation and sample RSVP journey. Nothing is sent or stored as a real response.", href: peopleUrl + "?tab=invitations", icon: "✉", label: "Preview guest view" },
    { title: "Seating planner", description: "Try the current table-layout preview with fictional sample guests.", href: "/dashboard/seating", icon: "▦", label: "Open preview" },
    { title: "Games & activities", description: "Explore the planned Evendia and GatherPlay event-day experience.", href: "/dashboard/games", icon: "✦", label: "Explore preview" },
  ];
  const statusLabel = event.archived_at ? "ARCHIVED" : event.status === "published" ? "PUBLISHED" : event.status.toUpperCase();

  return <div className="dash-page event-workspace-page">
    <div className="back-row"><Link href={event.archived_at ? "/dashboard/events?view=archived" : "/dashboard/events"}>← Back to my events</Link><span>PRIVATE EVENT WORKSPACE</span></div>
    <section className="event-workspace-hero">
      <div className={"event-workspace-art art-" + event.kind}><span>{event.kind === "wedding" ? "♡" : event.kind === "birthday" ? "✳" : event.kind === "conference" ? "✦" : "◇"}</span><small>{eventKindLabel(event.kind).toUpperCase()}</small></div>
      <div className="event-workspace-intro">
        <div className="event-workspace-kicker"><span>YOUR CELEBRATION</span><b>{statusLabel}</b></div>
        <h1>{event.title}</h1>
        <p>{formatEventDate(event.event_date)} <span>·</span> {event.venue || "Venue to be decided"}</p>
        {event.archived_at ? <section className="event-archive-state">
          <strong>This event is archived.</strong>
          <p>Its event details remain saved privately. Guest and planning modules are paused here until you restore the event.</p>
          <EventLifecycleForm eventId={event.id} archived/>
        </section> : <>
          <details className="event-edit-details"><summary className="dash-outline-button">Edit event details</summary><EventEditForm event={event}/></details>
          <Link className="dash-outline-button" href={"/dashboard/events/"+encodeURIComponent(event.id)+"/website"}>✳ Build event website →</Link>
          <details className="event-archive-details">
            <summary>Archive this event</summary>
            <p>Archiving removes this event from your active overview. Nothing is deleted, and you can restore it at any time.</p>
            <EventLifecycleForm eventId={event.id}/>
          </details>
        </>}
      </div>
    </section>
    {!event.archived_at ? <>
      <div className="event-workspace-section-heading"><div><span className="dash-eyebrow">YOUR EVENT, ONE HOME</span><h2>Planning workspace</h2><p>Event details are cloud-saved. Guest and invitation tools below are interactive previews using fictional browser-only records.</p></div></div>
      <div className="event-workspace-module-grid">
        {modules.map((item) => <article className="event-workspace-module" key={item.title}>
          <span className="event-workspace-module-icon">{item.icon}</span><div><h3>{item.title}</h3><p>{item.description}</p><Link href={item.href}>{item.label} →</Link></div>
        </article>)}
      </div>
      <div className="event-workspace-privacy"><strong>Private by default</strong><p>Your organizer workspace and cloud event record are private to your account. Guest names, sample invitations, and RSVP simulations remain in this browser and are not visible to invitees on another device.</p></div>
    </> : <div className="event-archive-paused"><strong>Workspace modules are paused for archived events.</strong><p>Restore this event to continue planning. Your stored event record is unchanged.</p></div>}
  </div>;
}
