"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatEventDate, readDemoEvents, type DemoEvent } from "@/lib/demo-events";
import { addEventDemoGuest, demoRsvpLabel, ensureEventDemoGuests, readEventDemoGuests, removeEventDemoGuest, type DemoGuestRsvp, type EventDemoGuest } from "@/lib/demo-guests";

type Tab = "guests" | "invitations";

export default function EventPeoplePage() {
  const params = useParams<{ eventId: string }>();
  const searchParams = useSearchParams();
  const eventId = params.eventId;
  const [eventItem, setEventItem] = useState<DemoEvent | null>(null);
  const [guests, setGuests] = useState<EventDemoGuest[]>([]);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const activeTab: Tab = searchParams.get("tab") === "invitations" ? "invitations" : "guests";

  useEffect(() => {
    const event = readDemoEvents().find((item) => item.id === eventId) ?? null;
    setEventItem(event);
    if (event) setGuests(ensureEventDemoGuests(eventId));
    setReady(true);
  }, [eventId]);

  useEffect(() => {
    function refresh() { setGuests(readEventDemoGuests(eventId)); }
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [eventId]);

  const counts = useMemo(() => ({
    total: guests.length,
    accepted: guests.filter((guest) => guest.rsvp === "accepted").length,
    awaiting: guests.filter((guest) => guest.rsvp === "awaiting").length,
    declined: guests.filter((guest) => guest.rsvp === "declined").length,
  }), [guests]);

  function addSampleGuest() {
    const guest = addEventDemoGuest(eventId);
    if (!guest) {
      setMessage("The sample guest name set is full. No custom or real guest details are collected in this preview.");
      return;
    }
    setGuests(readEventDemoGuests(eventId));
    setMessage(guest.name + " was added to this event's sample guest list.");
  }

  function removeSampleGuest(guest: EventDemoGuest) {
    if (!removeEventDemoGuest(eventId, guest.id)) {
      setMessage("The sample guest could not be removed from this browser.");
      return;
    }
    setGuests(readEventDemoGuests(eventId));
    setMessage(guest.name + " was removed from this sample event.");
  }

  if (!ready) return <div className="dash-page"><div className="empty-state"><h3>Opening event records…</h3><p>Loading sample guest data from this browser.</p></div></div>;
  if (!eventItem) return <div className="dash-page"><div className="back-row"><Link href="/dashboard/events">← Back to my events</Link><span>EVENT GUESTS</span></div><div className="empty-state"><h3>Event not found in this browser</h3><p>Create or open the event in the same browser to view its local preview records.</p></div></div>;

  return <div className="dash-page event-people-page">
    <div className="back-row"><Link href={"/dashboard/events/" + encodeURIComponent(eventId)}>← Back to event workspace</Link><span>EVENT PEOPLE · LOCAL PREVIEW</span></div>
    <div className="dash-heading"><div><div className="dash-eyebrow">{eventItem.name.toUpperCase()}</div><h1>{activeTab === "guests" ? <>Guest <em>directory.</em></> : <>Invitations <em>& RSVP.</em></>}</h1><p>{formatEventDate(eventItem.date)} · {eventItem.venue || "Venue to be decided"}</p></div>{activeTab === "guests" ? <button className="dash-button" type="button" onClick={addSampleGuest}>＋ Add sample guest</button> : null}</div>
    <div className="people-preview-alert"><span>ⓘ</span><p><strong>Fictional data only.</strong> These event-specific sample records are stored in this browser. No guest emails, phone numbers, real contacts, or invitation messages are collected or sent. Preview invitation links work only in this same browser.</p></div>
    <div className="people-tabs" role="tablist" aria-label="Event people">
      <Link role="tab" aria-selected={activeTab === "guests"} className={activeTab === "guests" ? "active" : ""} href={"/dashboard/events/" + encodeURIComponent(eventId) + "/people?tab=guests"}>Guest directory <span>{counts.total}</span></Link>
      <Link role="tab" aria-selected={activeTab === "invitations"} className={activeTab === "invitations" ? "active" : ""} href={"/dashboard/events/" + encodeURIComponent(eventId) + "/people?tab=invitations"}>Invitations <span>{counts.total}</span></Link>
    </div>
    <div className="people-count-grid">
      <article><small>Total sample guests</small><strong>{counts.total}</strong></article>
      <article><small>Attending</small><strong>{counts.accepted}</strong></article>
      <article><small>Awaiting response</small><strong>{counts.awaiting}</strong></article>
      <article><small>Unable to attend</small><strong>{counts.declined}</strong></article>
    </div>
    {message ? <p className="event-workspace-message" role="status">{message}</p> : null}
    {activeTab === "guests" ? <section className="people-table-panel">
      <div className="people-panel-heading"><div><span className="dash-eyebrow">ONE ROSTER FOR THIS EVENT</span><h2>Guest list</h2></div><span>{guests.length} sample records</span></div>
      {guests.length === 0 ? <div className="empty-state"><h3>No sample guests in this event</h3><p>Add a fictional sample guest to explore the event-specific directory.</p></div> : <div className="guest-table-wrap"><table className="guest-table people-table"><thead><tr><th>GUEST</th><th>GROUP</th><th>RSVP</th><th>ACTION</th></tr></thead><tbody>{guests.map((guest) => <tr key={guest.id}><td><div className="guest-name-cell"><span>{guest.name.split(" ").map((part) => part[0]).slice(0,2).join("")}</span><strong>{guest.name}</strong></div></td><td>{guest.group}</td><td><span className={"rsvp-status status-" + (guest.rsvp === "accepted" ? "confirmed" : guest.rsvp === "declined" ? "declined" : "pending")}><i/>{demoRsvpLabel(guest.rsvp)}</span></td><td><button className="people-remove-button" type="button" onClick={() => removeSampleGuest(guest)}>Remove sample</button></td></tr>)}</tbody></table></div>}
      <div className="people-panel-footer">Guest names are predefined fictional examples. Real guest entry, import, plus-ones, and contact details require authenticated server-side storage.</div>
    </section> : <section className="people-table-panel">
      <div className="people-panel-heading"><div><span className="dash-eyebrow">GUEST-FACING EXPERIENCE</span><h2>Invitation previews</h2></div><span>NOT SENT</span></div>
      {guests.length === 0 ? <div className="empty-state"><h3>No sample invitations</h3><p>Add sample guests first, then open their invitation previews here.</p></div> : <div className="invitation-preview-list">{guests.map((guest) => <article key={guest.id}><div><strong>{guest.name}</strong><small>{guest.group}</small></div><span className={"rsvp-status status-" + (guest.rsvp === "accepted" ? "confirmed" : guest.rsvp === "declined" ? "declined" : "pending")}><i/>{demoRsvpLabel(guest.rsvp)}</span><Link href={"/i/preview/" + encodeURIComponent(eventId) + "/" + encodeURIComponent(guest.invitationToken)}>Open preview ↗</Link></article>)}</div>}
      <div className="people-panel-footer">Opening a preview simulates the guest journey in this browser. These links are not live invitations and will not resolve on a guest's separate device.</div>
    </section>}
    <div className="event-workspace-privacy"><span>ⓘ</span><p><strong>Privacy boundary.</strong> These records are separate for each event in this browser only. No information is sent to Evendia's servers, an email provider, or GatherPlay.</p></div>
  </div>;
}
