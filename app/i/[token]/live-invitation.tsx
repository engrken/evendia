"use client";

import { useActionState } from "react";
import Link from "next/link";
import { submitPublicEventRsvpAction } from "@/app/dashboard/actions";
import {GuestSafetyReportForm} from "./guest-safety-report";
import {GuestDataRightsRequestForm} from "./guest-data-rights-request";
import { formatEventDate } from "@/lib/supabase/types";
import styles from "./invitation.module.css";

export type GuestRightsRequestItem={
  request_type:string;
  organizer_status:string;
  organizer_response:string|null;
  platform_response:string|null;
  created_at:string;
  updated_at:string;
};
export type PublicInvitationPayload = {
  event: {
    title: string;
    event_date: string | null;
    venue: string | null;
    website_slug: string | null;
  };
  guest: {
    first_name: string;
    last_name: string;
    guest_type: "adult" | "child" | "vendor" | "other";
    plus_one_allowed: boolean;
  };
  expires_at: string;
  rsvp: {
    response: "attending" | "declined" | "undecided";
    plus_one_attending: boolean;
    responded_at: string;
  } | null;
};

const responseLabel = {
  attending: "Joyfully attending",
  declined: "Regretfully declining",
  undecided: "Not yet decided",
} as const;

export function LiveInvitation({
  token,
  invitation,
  dataRightsRequests,
}: {
  token: string;
  invitation: PublicInvitationPayload;
  dataRightsRequests:GuestRightsRequestItem[];
}) {
  const [state, action, pending] = useActionState(submitPublicEventRsvpAction, {});
  const rsvp = state.rsvp ?? invitation.rsvp;
  const guestName = [invitation.guest.first_name, invitation.guest.last_name].filter(Boolean).join(" ");
  const websiteSlug = typeof invitation.event.website_slug === "string"
    && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(invitation.event.website_slug)
    ? invitation.event.website_slug
    : null;

  return (
    <main className={styles.page}>
      <div className={styles.topline}>
        <Link href="/">✳ evendia</Link>
        <span>YOUR PRIVATE INVITATION</span>
      </div>
      <section className={styles.invitation}>
        <div className={styles.ornament} aria-hidden="true"><span>✳</span><i/><span>♡</span></div>
        <div className={styles.kicker}>WITH JOY, YOU ARE INVITED</div>
        <h1>You're <em>invited.</em></h1>
        <p className={styles.intro}>Dear</p>
        <div className={styles.couple}>{guestName}</div>
        <p className={styles.inviteLine}>We would be delighted to celebrate this special occasion with you.</p>
        <div className={styles.rule}><span>✧</span></div>
        <div className={styles.recipient}>
          <small>THIS INVITATION IS FOR</small>
          <strong>{guestName}</strong>
          <span>{invitation.guest.plus_one_allowed ? "You may bring one guest." : "One invitation is reserved for you."}</span>
        </div>
        <div className={styles.eventDetails}>
          <div><small>THE DATE</small><strong>{formatEventDate(invitation.event.event_date)}</strong><span>Please keep this date reserved.</span></div>
          <div><small>THE PLACE</small><strong>{invitation.event.venue || "Venue to be announced"}</strong><span>Event location</span></div>
        </div>
        {websiteSlug ? (
          <div className={styles.websiteLinkWrap}>
            <Link className={styles.websiteLink} href={"/e/" + websiteSlug}>
              View the event website <span aria-hidden="true">↗</span>
            </Link>
          </div>
        ) : null}

        <section className={styles.rsvp}>
          <div className={styles.kicker}>KINDLY REPLY USING THIS PRIVATE LINK</div>
          <h2>Will you join us?</h2>
          <p>Your response will be saved for the event organizer.</p>
          {rsvp ? (
            <div className={styles.responseNotice} role="status" aria-live="polite">
              <strong>{responseLabel[rsvp.response]}</strong>
              <span>
                {rsvp.plus_one_attending
                  ? "Your RSVP includes your invited plus-one."
                  : "Your response has been recorded."}
              </span>
              {state.message ? <span>{state.message}</span> : null}
            </div>
          ) : null}
          <form action={action} className={styles.rsvpForm}>
            <input type="hidden" name="token" value={token}/>
            <label className={styles.rsvpField}>
              Your response
              <select
                name="response"
                key={rsvp?.response ?? "new"}
                defaultValue={rsvp?.response ?? "attending"}
                required
              >
                <option value="attending">Joyfully accept</option>
                <option value="declined">Regretfully decline</option>
                <option value="undecided">I am not sure yet</option>
              </select>
            </label>
            {invitation.guest.plus_one_allowed ? (
              <label className={styles.plusOneField}>
                <input
                  type="checkbox"
                  name="plusOneAttending"
                  key={String(rsvp?.plus_one_attending ?? false)}
                  defaultChecked={rsvp?.plus_one_attending ?? false}
                />
                My invited plus-one will attend with me
              </label>
            ) : null}
            {state.error ? <p className={styles.rsvpError} role="alert">{state.error}</p> : null}
            <button className={styles.rsvpSubmit} type="submit" disabled={pending}>
              {pending ? "Saving your response…" : rsvp ? "Update my RSVP" : "Send my RSVP"}
            </button>
          </form>
          <p className={styles.responseFootnote}>You can update your response using this same invitation link before it expires.</p>
        </section>

        <GuestSafetyReportForm token={token}/>
        <GuestDataRightsRequestForm token={token} requests={dataRightsRequests}/>

        <div className={styles.sampleNote}>
          This link is private to the person invited. It expires on{" "}
          {new Intl.DateTimeFormat("en",{dateStyle:"long",timeZone:"UTC"}).format(new Date(invitation.expires_at))}.
          Do not forward it to others.
        </div>
      </section>
      <footer className={styles.footer}>
        <span>PLAN. CELEBRATE. REMEMBER.</span>
        <Link href="/">Made with Evendia ✳</Link>
      </footer>
    </main>
  );
}
