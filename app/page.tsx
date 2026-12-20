const features = [
  {
    number: "01",
    title: "Your event, your way",
    description:
      "Create a beautiful event website with the details guests need, from your story and schedule to travel notes and thoughtful FAQs.",
    icon: "✳",
    tag: "Event websites",
  },
  {
    number: "02",
    title: "Every guest, thoughtfully considered",
    description:
      "Bring households, invitations, plus-ones, RSVP answers, and guest preferences into one clear guest list.",
    icon: "♡",
    tag: "Guests & RSVPs",
  },
  {
    number: "03",
    title: "A place for everyone",
    description:
      "Arrange tables, map the room, and place each guest with a visual seating plan designed for the way your celebration unfolds.",
    icon: "⌘",
    tag: "Seating planner",
  },
];

const eventTypes = [
  { label: "Weddings", detail: "The first complete experience", symbol: "♡" },
  { label: "Birthdays", detail: "Gather your favorite people", symbol: "✳" },
  { label: "Graduations", detail: "Celebrate a new chapter", symbol: "✦" },
  { label: "Corporate events", detail: "Bring teams together", symbol: "▦" },
];

function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <span className={small ? "brand-mark brand-mark-small" : "brand-mark"} aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <path d="M20 3.8 23.7 15l11.2 5-11.2 3.7L20 35l-3.7-11.3L5 20l11.3-5L20 3.8Z" fill="currentColor" />
        <circle cx="30.5" cy="9.5" r="3" fill="#C8A96B" />
      </svg>
    </span>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10h11M10 5l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SeatingPreview() {
  return (
    <div className="seating-preview" aria-label="Illustrative seating plan preview">
      <div className="seating-topline">
        <span className="preview-eyebrow">RECEPTION FLOOR PLAN</span>
        <span className="live-dot"><i /> Sample layout</span>
      </div>
      <div className="venue-canvas">
        <div className="venue-label venue-label-stage">HEAD TABLE</div>
        <div className="venue-stage"><span>THE COUPLE</span></div>
        <div className="venue-table table-one"><b>01</b><span>8 seats</span></div>
        <div className="venue-table table-two"><b>02</b><span>8 seats</span></div>
        <div className="venue-table table-three"><b>03</b><span>8 seats</span></div>
        <div className="venue-table table-four"><b>04</b><span>8 seats</span></div>
        <div className="venue-table table-five"><b>05</b><span>8 seats</span></div>
        <div className="dance-floor"><span>✧</span><small>DANCE FLOOR</small></div>
        <div className="venue-label venue-label-bar">BAR</div>
        <div className="venue-bar" />
      </div>
      <div className="seating-footer">
        <div><strong>40</strong><span>seats planned</span></div>
        <div><strong>5</strong><span>guest tables</span></div>
        <div><strong>1</strong><span>happy couple</span></div>
      </div>
    </div>
  );
}

function WorkspacePreview() {
  return (
    <div className="workspace-card" aria-label="Illustrative event dashboard preview">
      <div className="workspace-header">
        <div className="workspace-brand"><BrandMark small /><span>evendia</span></div>
        <div className="avatar-stack"><i>E</i><i>L</i><b>+</b></div>
      </div>
      <div className="workspace-body">
        <div className="workspace-kicker">YOUR EVENT WORKSPACE</div>
        <div className="workspace-title">Emma & Liam</div>
        <div className="workspace-date">A day to remember · Sample event</div>
        <div className="workspace-progress">
          <div><span>Planning overview</span><b>In progress</b></div>
          <div className="progress-track"><i /></div>
          <small>Keep every little detail in one place.</small>
        </div>
        <div className="workspace-stats">
          <div><span className="stat-icon gold">♡</span><strong>128</strong><small>Guest list</small></div>
          <div><span className="stat-icon sage">✓</span><strong>86</strong><small>RSVPs received</small></div>
          <div><span className="stat-icon blush">⌂</span><strong>12</strong><small>Tables planned</small></div>
        </div>
        <div className="workspace-bottom">
          <div><span className="mini-label">UP NEXT</span><strong>Bring the seating plan together</strong></div>
          <span className="mini-arrow"><ArrowIcon /></span>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#top" aria-label="Evendia home">
            <BrandMark />
            <span>evendia</span>
          </a>
          <nav className="main-nav" aria-label="Main navigation">
            <a href="#experience">The experience</a>
            <a href="#seating">Seating planner</a>
            <a href="#occasions">Occasions</a>
          </nav>
          <a className="header-cta" href="/dashboard">Organizer preview <ArrowIcon /></a>
        </div>
      </header>

      <section className="hero section-shell" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span /> A little more magic in the planning</div>
          <h1>Everything coming together for <em>the moments</em> that matter.</h1>
          <p className="hero-description">
            From the first invitation to the last dance, bring your event website, guests, RSVPs, and seating plan into one thoughtful space.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="#experience">Explore the experience <ArrowIcon /></a>
            <a className="text-link" href="#seating">Discover the seating planner <span>↗</span></a>
          </div>
          <div className="hero-note"><span className="note-stars">✳</span> Made for meaningful gatherings, big and small.</div>
        </div>
        <div className="hero-visual">
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />
          <div className="floating-note note-top"><span>✧</span><div><b>All together</b><small>One lovely place</small></div></div>
          <WorkspacePreview />
          <div className="seating-float"><SeatingPreview /></div>
          <div className="floating-note note-bottom"><span className="note-check">✓</span><div><b>Room for everyone</b><small>Every seat has a place</small></div></div>
        </div>
      </section>

      <section className="trust-strip">
        <div className="section-shell trust-inner">
          <span>THE DETAILS THAT MAKE A DAY</span>
          <i />
          <span>THE PEOPLE WHO MAKE IT SPECIAL</span>
          <i />
          <span>THE MEMORIES THAT STAY</span>
        </div>
      </section>

      <section className="experience section-shell" id="experience">
        <div className="section-heading">
          <div className="eyebrow">A clearer way to bring it all together</div>
          <h2>One beautiful space.<br /><em>Every little detail.</em></h2>
          <p>Less juggling between tools. More time for the moments you are planning.</p>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.number}>
              <div className="feature-top"><span>{feature.number}</span><b>{feature.icon}</b></div>
              <div className="feature-tag">{feature.tag}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <a href="#roadmap" aria-label={"Explore planned " + feature.tag}>Explore the possibilities <ArrowIcon /></a>
            </article>
          ))}
        </div>
      </section>

      <section className="seating-section" id="seating">
        <div className="section-shell seating-layout">
          <div className="seating-copy">
            <div className="eyebrow"><span /> A seat for every story</div>
            <h2>Make room for<br /><em>everyone.</em></h2>
            <p>Picture your venue. Arrange your tables. Find the right place for every guest. Evendia’s planned visual seating planner will help turn a room full of possibilities into a floor plan that feels just right.</p>
            <div className="seating-points">
              <div><span>01</span><p><b>Design the room</b><small>Place tables, a dance floor, and the details in between.</small></p></div>
              <div><span>02</span><p><b>Bring guests to their seats</b><small>Connect the guest list with table and seat assignments.</small></p></div>
              <div><span>03</span><p><b>Share the plan</b><small>Prepare clear layouts and lists for your venue team.</small></p></div>
            </div>
            <a className="button button-light" href="#roadmap">See what we are building <ArrowIcon /></a>
          </div>
          <div className="seating-art">
            <div className="art-caption"><span>THE RECEPTION</span><span>AN ILLUSTRATIVE CONCEPT</span></div>
            <SeatingPreview />
            <div className="art-flower flower-one">✳</div>
            <div className="art-flower flower-two">✳</div>
          </div>
        </div>
      </section>

      <section className="occasions section-shell" id="occasions">
        <div className="occasion-intro">
          <div className="eyebrow">Made for your kind of moment</div>
          <h2>Not just one kind<br />of <em>celebration.</em></h2>
          <p>Weddings are where our story begins. The same thoughtful event tools are being designed to grow with every reason to gather.</p>
        </div>
        <div className="occasion-list">
          {eventTypes.map((event, index) => (
            <div className={"occasion-row" + (index === 0 ? " occasion-first" : "")} key={event.label}>
              <span className="occasion-symbol">{event.symbol}</span>
              <div><h3>{event.label}</h3><small>{event.detail}</small></div>
              <span className="occasion-index">0{index + 1}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="closing-cta" id="roadmap">
        <div className="closing-inner section-shell">
          <div className="closing-spark">✳</div>
          <div className="eyebrow">A new way to celebrate</div>
          <h2>Let the planning feel<br /><em>like part of the joy.</em></h2>
          <p>Evendia is taking shape, one thoughtful detail at a time.</p>
          <a className="button button-primary" href="#top">Back to the beginning <ArrowIcon /></a>
          <span className="closing-note">PLAN. CELEBRATE. REMEMBER.</span>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-inner section-shell">
          <a className="brand footer-brand" href="#top"><BrandMark /><span>evendia</span></a>
          <span className="footer-tagline">A thoughtful home for every celebration.</span>
          <nav className="footer-legal" aria-label="Legal documents"><a href="/privacy">Privacy Notice</a><a href="/terms">Terms of Service</a><a href="/access">Account access</a></nav>
          <span className="footer-copy">© {new Date().getFullYear()} Evendia. Made for moments that matter.</span>
        </div>
      </footer>
    </main>
  );
}
