import Link from "next/link";

export default function InvitationsPage() {
  return (
    <div className="dash-page invitations-page">
      <div className="dash-heading">
        <div>
          <div className="dash-eyebrow">A THOUGHTFUL WAY TO INVITE</div>
          <h1>Invitations <em>& guest view.</em></h1>
          <p>See the experience your guests will open from their personal invitation link.</p>
        </div>
        <Link className="dash-button" href="/i/sample-emma-liam">Preview guest view ↗</Link>
      </div>
      <div className="guest-preview-note">
        <span>ⓘ</span>
        <p><strong>Preview only.</strong> This is a fixed fictional invitation. No invitations are sent, no recipient data is collected, and RSVP actions are simulated in the guest's browser.</p>
      </div>
      <section className="invite-demo-card">
        <div className="invite-demo-art">
          <span className="invite-demo-flower">✳</span>
          <small>AN INVITATION TO CELEBRATE</small>
          <strong>Emma <i>&</i> Liam</strong>
          <span>JUNE 12, 2027 · ILOILO CITY</span>
        </div>
        <div className="invite-demo-details">
          <div className="invite-demo-status"><span>DEMO INVITATION</span><b>NOT SENT</b></div>
          <h2>Ava Morgan</h2>
          <p>One guest · Sample wedding invitation</p>
          <div className="invite-demo-link"><span>GUEST-FACING PREVIEW</span><Link href="/i/sample-emma-liam">Open invitation ↗</Link></div>
          <div className="invite-demo-foot"><span>Opaque, revocable invitation links will be generated after secure backend setup.</span></div>
        </div>
      </section>
      <div className="invite-feature-grid">
        <article><span>♡</span><h3>Personal guest view</h3><p>Guests see only the details and attendance allowance intended for their invitation.</p></article>
        <article><span>✓</span><h3>RSVP in one place</h3><p>Responses will update the event's canonical guest record, with an audit history.</p></article>
        <article><span>✦</span><h3>Event-day access</h3><p>When enabled by the organizer, the invitation can reveal schedules, check-in, and live activities.</p></article>
      </div>
      <div className="invite-integration-note">
        <div><span className="dash-eyebrow">PLANNED CONNECTION</span><h2>Make the invitation more interactive.</h2><p>Guests will be able to join organizer-hosted GatherPlay activities from this same guest experience when a game session is opened.</p></div>
        <Link href="/dashboard/games">Explore games & activities →</Link>
      </div>
    </div>
  );
}