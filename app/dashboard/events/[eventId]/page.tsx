import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentEvent } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";
import { EventEditForm } from "./event-edit-form";

const modules = [
  { title: "Guest list", description: "Guest records and recipient management are being connected to secure event-level storage.", href: null, icon: "♡", label: "Coming next" },
  { title: "Invitations", description: "Recipient-scoped invitation links and live RSVP collection are not enabled yet.", href: null, icon: "✉", label: "Coming next" },
  { title: "Seating planner", description: "Try the current table-layout preview with fictional sample guests.", href: "/dashboard/seating", icon: "▦", label: "Open preview" },
  { title: "Games & activities", description: "Explore the planned Evendia and GatherPlay event-day experience.", href: "/dashboard/games", icon: "✦", label: "Explore preview" },
];

export default async function EventWorkspacePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const event = await getCurrentEvent(eventId);
  if (!event) notFound();

  return <div className="dash-page event-workspace-page">
    <div className="back-row"><Link href="/dashboard/events">← Back to my events</Link><span>PRIVATE EVENT WORKSPACE</span></div>
    <section className="event-workspace-hero">
      <div className={"event-workspace-art art-" + event.kind}><span>{event.kind === "wedding" ? "♡" : event.kind === "birthday" ? "✳" : event.kind === "conference" ? "✦" : "◇"}</span><small>{eventKindLabel(event.kind).toUpperCase()}</small></div>
      <div className="event-workspace-intro">
        <div className="event-workspace-kicker"><span>YOUR CELEBRATION</span><b>PRIVATE DRAFT</b></div>
        <h1>{event.title}</h1>
        <p>{formatEventDate(event.event_date)} <span>·</span> {event.venue || "Venue to be decided"}</p>
        <details className="event-edit-details"><summary className="dash-outline-button">Edit event details</summary><EventEditForm event={event}/></details>
      </div>
    </section>
    <div className="event-workspace-section-heading"><div><span className="dash-eyebrow">YOUR EVENT, ONE HOME</span><h2>Planning workspace</h2><p>Core event details are cloud-saved. Guest data and invitations remain unavailable until their secure workflows are released.</p></div></div>
    <div className="event-workspace-module-grid">
      {modules.map((item) => <article className="event-workspace-module" key={item.title}>
        <span className="event-workspace-module-icon">{item.icon}</span><div><h3>{item.title}</h3><p>{item.description}</p>{item.href ? <Link href={item.href}>{item.label} →</Link> : <span className="event-module-soon">{item.label}</span>}</div>
      </article>)}
    </div>
    <div className="event-workspace-privacy"><strong>Private by default</strong><p>This event belongs to your workspace. It is not publicly published, and no guest contact details or invitation recipients have been created.</p></div>
  </div>;
}
