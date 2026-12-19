"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatEventDate, syncDemoEventFromCloud, type DemoEvent } from "@/lib/demo-events";
import { addEventDemoGuest, demoRsvpLabel, ensureEventDemoGuests, readEventDemoGuests, removeEventDemoGuest, type EventDemoGuest } from "@/lib/demo-guests";

type Tab = "guests" | "invitations";

export function EventPeoplePreview({ event }: { event: Omit<DemoEvent, "createdAt"> }) {
  const params = useParams<{ eventId: string }>();
  const searchParams = useSearchParams();
  const eventId = params.eventId;
  const [guests, setGuests] = useState<EventDemoGuest[]>([]);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const activeTab: Tab = searchParams.get("tab") === "invitations" ? "invitations" : "guests";

  useEffect(() => {
    syncDemoEventFromCloud(event);
    setGuests(ensureEventDemoGuests(eventId));
    setReady(true);
  }, [event, eventId]);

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

  async function copyPreviewLink(token: string) {
    const url = window.location.origin + "/i/preview/" + encodeURIComponent(eventId) + "/" + encodeURIComponent(token);
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Local preview link copied. It only works in this browser profile and is not a live guest invitation.");
    } catch {
      setMessage("Copy was unavailable. Open the preview link directly from this list instead.");
    }
  }

  if (!ready) return <div className="dash-page"><div className="empty-state"><h3>Opening event records…</h3><p>Preparing fictional guest data for this cloud event.</p></div></div>;

  return <div className="dash-page event-people-page">
    <div className="back-row"><Link href={"/dashboard/events/" + encodeURIComponent(eventId)}>← Back to event workspace</Link><span>EVENT PEOPLE · PREVIEW</span></div>
    <div className="dash-heading"><div><div className="dash-eyebrow">{event.name.toUpperCase()}</div><h1>{activeTab === "guests" ? <>Guest <em>directory.</em></> : <>Invitations <em>& RSVP.</em></>}</h1><p>{formatEventDate(event.date)} · {event.venue || "Venue to be decided"}</p></div>{activeTab === "guests" ? <button className="dash-button" type="button" onClick={addSampleGuest}>＋ Add sample guest</button> : null}</div>
    <div className="people-preview-alert"><span>ⓘ</span><p><strong>Fictional data only.</strong> The event details come from your cloud event. Guest names, sample RSVPs, and preview tokens remain in this browser only. No guest emails, phone numbers, real contacts, or invitation messages are collected or sent.</p></div>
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
      <div className="people-panel-footer">Guest names are predefined fictional examples. Real guest entry, import, plus-ones, contact details, and server-side RSVP collection are not enabled.</div>
    </section> : <section className="people-table-panel">
      <div className="people-panel-heading"><div><span className="dash-eyebrow">GUEST-FACING EXPERIENCE</span><h2>Invitation previews</h2></div><span>NOT SENT</span></div>
      {guests.length === 0 ? <div className="empty-state"><h3>No sample invitations</h3><p>Add sample guests first, then open their invitation previews here.</p></div> : <div className="invitation-preview-list">{guests.map((guest) => <article key={guest.id}><div><strong>{guest.name}</strong><small>{guest.group}</small></div><span className={"rsvp-status status-" + (guest.rsvp === "accepted" ? "confirmed" : guest.rsvp === "declined" ? "declined" : "pending")}><i/>{demoRsvpLabel(guest.rsvp)}</span><Link href={"/i/preview/" + encodeURIComponent(eventId) + "/" + encodeURIComponent(guest.invitationToken)}>Open guest view ↗</Link><button className="people-remove-button" type="button" onClick={() => copyPreviewLink(guest.invitationToken)}>Copy preview link</button></article>)}</div>}
      <div className="people-panel-footer">This guest-view link opens a fictional sample invitation on this browser profile only. It is not a shareable live invitation and does not save a response to the organizer's cloud account.</div>
    </section>}
    <div className="event-workspace-privacy"><span>ⓘ</span><p><strong>Privacy boundary.</strong> Only event display details are cloud-saved. Guest names and RSVP simulation data stay in your current browser and are not synchronized to other devices.</p></div>
  </div>;
}
