"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "./invitation.module.css";

type ResponseChoice = "accept" | "decline";

export function InvitationPreview() {
  const [response, setResponse] = useState<ResponseChoice | null>(null);

  return (
    <main className={styles.page}>
      <div className={styles.topline}><Link href="/">✳ evendia</Link><span>GUEST INVITATION PREVIEW</span></div>
      <section className={styles.invitation}>
        <div className={styles.ornament} aria-hidden="true"><span>✳</span><i/><span>♡</span></div>
        <div className={styles.kicker}>WITH FULL HEARTS AND GREAT JOY</div>
        <h1>You're <em>invited.</em></h1>
        <p className={styles.intro}>Together with their families,</p>
        <div className={styles.couple}>Emma <span>&</span> Liam</div>
        <p className={styles.inviteLine}>would love for you to be part of their special day.</p>
        <div className={styles.rule}><span>✧</span></div>
        <div className={styles.recipient}><small>THIS INVITATION IS FOR</small><strong>Ava Morgan</strong><span>One seat reserved</span></div>
        <div className={styles.eventDetails}>
          <div><small>THE DATE</small><strong>Saturday, June 12, 2027</strong><span>4:00 in the afternoon</span></div>
          <div><small>THE PLACE</small><strong>The Garden Pavilion</strong><span>Iloilo City · Sample venue</span></div>
          <div><small>THE CELEBRATION</small><strong>Ceremony & reception</strong><span>Dress code · Garden formal</span></div>
        </div>
        <div className={styles.schedule}>
          <div><small>4:00 PM</small><span>Wedding ceremony</span></div>
          <div><small>5:00 PM</small><span>Photos & cocktails</span></div>
          <div><small>6:00 PM</small><span>Dinner and celebration</span></div>
        </div>
        <section className={styles.rsvp}>
          <div className={styles.kicker}>KINDLY REPLY BY MAY 15, 2027</div>
          <h2>Will you join us?</h2>
          <p>Your reply helps the hosts prepare a place for everyone.</p>
          {response ? (
            <div className={styles.responseNotice} role="status" aria-live="polite">
              <strong>{response === "accept" ? "We're so glad you're coming!" : "Thank you for letting us know."}</strong>
              <span>This is a demonstration only. Your reply has not been sent or saved for the hosts.</span>
              <button type="button" onClick={() => setResponse(null)}>Change sample response</button>
            </div>
          ) : (
            <div className={styles.rsvpActions}>
              <button type="button" onClick={() => setResponse("accept")}>Joyfully accept</button>
              <button type="button" onClick={() => setResponse("decline")}>Regretfully decline</button>
            </div>
          )}
        </section>
        <section className={styles.gameAccess}>
          <div className={styles.gameIcon}>✦</div>
          <div><small>AFTER THE CEREMONY</small><strong>A little fun may be waiting.</strong><p>If Emma & Liam open a GatherPlay game for the celebration, a secure Join game button will appear here. No live game is attached to this invitation preview.</p></div>
          <span className={styles.planned}>PLANNED</span>
        </section>
        <div className={styles.sampleNote}>This is a fictional Evendia guest-view preview. Event details and RSVP actions are illustrative and are not connected to an organizer account.</div>
      </section>
      <footer className={styles.footer}><span>PLAN. CELEBRATE. REMEMBER.</span><Link href="/">Made with Evendia ✳</Link></footer>
    </main>
  );
}