"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { formatEventDate, readDemoEvents, type DemoEvent } from "@/lib/demo-events";
import { demoRsvpLabel, findEventDemoInvitation, updateEventDemoRsvp, type EventDemoGuest } from "@/lib/demo-guests";
import styles from "../../../invitation.module.css";

export default function LocalInvitationPreviewPage() {
  const params = useParams<{ eventId: string; token: string }>();
  const [eventItem, setEventItem] = useState<DemoEvent | null>(null);
  const [guest, setGuest] = useState<EventDemoGuest | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const event = readDemoEvents().find((item) => item.id === params.eventId) ?? null;
    const invitation = findEventDemoInvitation(params.eventId, params.token);
    setEventItem(event);
    setGuest(invitation);
    setReady(true);
  }, [params.eventId, params.token]);

  function respond(status: "accepted" | "declined") {
    const updated = updateEventDemoRsvp(params.eventId, params.token, status);
    if (!updated) {
      setMessage("This local preview could not save your response in the current browser.");
      return;
    }
    setGuest(updated);
    setMessage("Your sample response has been saved in this browser.");
  }

  if (!ready) return <main className={styles.page}><p>Opening your invitation…</p></main>;
  if (!eventItem || !guest) return <main className={styles.page}><section className={styles.card}><span className={styles.eyebrow}>EVENDIA INVITATION PREVIEW</span><h1>This preview isn't available here.</h1><p>This invitation exists only in the organizer's browser. It is not a shareable guest link. Open it from the event's invitation workspace on the same device.</p><Link href="/dashboard/events">Back to events →</Link></section></main>;

  return <main className={styles.page}>
    <section className={styles.card}>
      <div className={styles.flower}>✳</div>
      <span className={styles.eyebrow}>YOU ARE INVITED</span>
      <h1>{eventItem.name}</h1>
      <div className={styles.rule}/>
      <p className={styles.salutation}>Dear {guest.name},</p>
      <p className={styles.message}>We would be delighted to have you join us for this special gathering.</p>
      <div className={styles.details}>
        <div><small>DATE</small><strong>{formatEventDate(eventItem.date)}</strong></div>
        <div><small>LOCATION</small><strong>{eventItem.venue || "Venue to be announced"}</strong></div>
      </div>
      <div className={styles.response}>
        <small>YOUR SAMPLE RSVP</small>
        <strong>{demoRsvpLabel(guest.rsvp)}</strong>
        <p>{guest.rsvp === "awaiting" ? "Please let the organizer know whether you can attend." : "Your sample response is recorded in this browser preview."}</p>
        <div className={styles.actions}>
          <button type="button" onClick={() => respond("accepted")}>Joyfully accept</button>
          <button type="button" onClick={() => respond("declined")}>Decline</button>
        </div>
        {message ? <p className={styles.status} role="status">{message}</p> : null}
      </div>
      <p className={styles.privacy}>This is a fictional, browser-local preview. It is not a live invitation and your response is not sent to the organizer's account or a server.</p>
      <Link className={styles.back} href={"/dashboard/events/" + encodeURIComponent(eventItem.id) + "/people?tab=invitations"}>Return to organizer preview</Link>
    </section>
  </main>;
}
