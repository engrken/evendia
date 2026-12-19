import Link from "next/link";

export default function GamesPage() {
  return (
    <div className="dash-page games-page">
      <div className="dash-heading">
        <div>
          <div className="dash-eyebrow">BRING EVERYONE INTO THE MOMENT</div>
          <h1>Games & <em>activities.</em></h1>
          <p>Optional event-day experiences, managed by the organizer and joined by guests.</p>
        </div>
        <span className="games-status-pill">PLANNED INTEGRATION</span>
      </div>
      <section className="games-integration-hero">
        <div className="games-integration-copy">
          <span>EVENDIA × GATHERPLAY</span>
          <h2>One celebration.<br/><em>More ways to connect.</em></h2>
          <p>Imagine starting Human Bingo during the reception. Guests open their Evendia invitation, tap Join game, and enter the live activity while the organizer operates the session.</p>
          <Link href="/i/sample-emma-liam">See where guests will join ↗</Link>
        </div>
        <div className="games-bingo-art" aria-label="Illustrative Human Bingo game card">
          <div className="games-bingo-top"><span>GATHERPLAY</span><b>HUMAN BINGO</b></div>
          <div className="games-bingo-grid">
            {["MEET","A","NEW","FRIEND","✦","SHARE","A","STORY","SAY","HELLO","SMILE","PLAY","TOGETHER","✳","BINGO","GOOD","VIBES","ALL","AROUND","YOU","MAKE","A","MEMORY","TODAY","♡"].map((item,index)=><span className={index===12?"free":""} key={index}>{item}</span>)}
          </div>
          <small>ILLUSTRATIVE CONCEPT · NOT LIVE</small>
        </div>
      </section>
      <div className="guest-preview-note">
        <span>ⓘ</span>
        <p><strong>Not connected yet.</strong> GatherPlay's current Human Bingo room flow is browser-local. Cross-device game rooms and a secure Evendia handoff must be implemented before guests can join from separate devices.</p>
      </div>
      <section className="games-flow-section">
        <div className="section-heading-row"><div><span className="dash-eyebrow">HOW THE FUTURE FLOW WILL WORK</span><h2>From host to every guest</h2></div></div>
        <div className="games-flow-grid">
          <article><span>01</span><b>Organizer opens a game</b><p>Choose Human Bingo, set the session window, and start or end the room from the event workspace.</p></article>
          <article><span>02</span><b>Invitation unlocks access</b><p>The guest sees a Join game action only when the organizer has an active session and the invitation is valid.</p></article>
          <article><span>03</span><b>GatherPlay runs the game</b><p>Players join the event-scoped room without creating a separate organizer account. Game controls remain with the host.</p></article>
        </div>
      </section>
      <section className="games-boundary-card">
        <div><span className="dash-eyebrow">INTEGRATION PRINCIPLE</span><h2>Connected, not combined.</h2><p>Evendia remains the source of truth for events, guests, and invitations. GatherPlay remains responsible for game rooms, live player state, and results. A short-lived, event-scoped handoff connects the two—without sharing database credentials or exposing guest contact details.</p></div>
      </section>
    </div>
  );
}