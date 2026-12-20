import Link from "next/link";
import { getCurrentOrganizerDashboardInsights, listCurrentEvents } from "@/lib/supabase/data";
import { eventKindLabel, formatEventDate } from "@/lib/supabase/types";
import type { EventRecord } from "@/lib/supabase/types";

function todayInZone(timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const values: Record<string, string> = {};
    for (const part of parts) values[part.type] = part.value;
    return [values.year, values.month, values.day].join("-");
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function daysUntil(value: string | null, timeZone: string) {
  if (!value) return null;
  const today = todayInZone(timeZone).split("-").map(Number);
  const target = value.split("-").map(Number);
  if (today.length !== 3 || target.length !== 3 || [...today, ...target].some((part) => !Number.isFinite(part))) return null;
  return Math.round((Date.UTC(target[0], target[1] - 1, target[2]) - Date.UTC(today[0], today[1] - 1, today[2])) / 86400000);
}

function nextPlanningStep(event: EventRecord, insight: {
  guestCount: number;
  activeInvitations: number;
  seatingPlans: number;
  scheduleItems: number;
  tasksTotal: number;
  tasksCompleted: number;
  websitePublished: boolean;
} | undefined) {
  const base = "/dashboard/events/" + encodeURIComponent(event.id);
  if (!event.event_date || !event.venue) return { label: "Complete event details", href: base };
  if (!insight?.guestCount) return { label: "Build the guest list", href: base + "/people?tab=guests" };
  if (insight.activeInvitations < insight.guestCount) return { label: "Issue guest invitations", href: base + "/people?tab=invitations" };
  if (!insight.seatingPlans) return { label: "Create the seating plan", href: base + "/seating" };
  if (!insight.scheduleItems) return { label: "Build event timeline", href: base + "/timeline" };
  if (!insight.tasksTotal || insight.tasksCompleted < insight.tasksTotal) return { label: "Review the planning checklist", href: base + "/checklist" };
  if (!insight.websitePublished) return { label: "Review the event website", href: base + "/website" };
  return { label: "Review event workspace", href: base };
}

export default async function OrganizerOverviewPage() {
  const events = await listCurrentEvents();
  const insights = await getCurrentOrganizerDashboardInsights(events);
  const insightsByEvent = new Map((insights?.events ?? []).map((item) => [item.eventId, item]));
  const upcoming = events
    .filter((event) => !event.event_date || event.event_date >= todayInZone(event.timezone || "UTC"))
    .sort((a, b) => (a.event_date ?? "9999-12-31").localeCompare(b.event_date ?? "9999-12-31"));
  const nextEvent = upcoming[0] ?? null;
  const planningEvents = (upcoming.length ? upcoming : events).slice(0, 4);
  const totals = insights?.totals ?? null;
  const responseTotal = totals?.totalGuests ?? 0;
  const percent = (value: number) => responseTotal > 0 ? Math.round((value / responseTotal) * 100) : 0;

  return <div className="dash-page dashboard-v2">
    <div className="dash-heading dashboard-heading-v2">
      <div>
        <div className="dash-eyebrow">YOUR EVENDIA CONTROL CENTER</div>
        <h1>Plan with <em>clarity.</em></h1>
        <p>A live overview of your workspace, guest responses, and the next steps for every celebration.</p>
      </div>
      <div className="dashboard-heading-actions">
        <Link className="dash-outline-button" href="/dashboard/events">All events</Link>
        <Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link>
      </div>
    </div>

    {nextEvent ? <section className="dashboard-next-event">
      <div className="dashboard-next-copy">
        <span className="dashboard-overline">YOUR NEXT CELEBRATION</span>
        <h2>{nextEvent.title}</h2>
        <p>{formatEventDate(nextEvent.event_date)} <span>·</span> {nextEvent.venue || "Venue to be decided"}</p>
        <div className="dashboard-next-actions">
          <Link href={"/dashboard/events/" + encodeURIComponent(nextEvent.id)}>Open event workspace →</Link>
          <Link href={nextPlanningStep(nextEvent, insightsByEvent.get(nextEvent.id)).href}>Next: {nextPlanningStep(nextEvent, insightsByEvent.get(nextEvent.id)).label}</Link>
        </div>
      </div>
      <div className="dashboard-countdown">
        <strong>{daysUntil(nextEvent.event_date, nextEvent.timezone) === null ? "—" : daysUntil(nextEvent.event_date, nextEvent.timezone) === 0 ? "Today" : daysUntil(nextEvent.event_date, nextEvent.timezone)! > 0 ? String(daysUntil(nextEvent.event_date, nextEvent.timezone)) : "Past"}</strong>
        <span>{daysUntil(nextEvent.event_date, nextEvent.timezone) === null ? "DATE TO BE SET" : daysUntil(nextEvent.event_date, nextEvent.timezone) === 0 ? "EVENT DAY" : daysUntil(nextEvent.event_date, nextEvent.timezone)! > 0 ? "DAYS TO GO" : "EVENT DATE"}</span>
      </div>
      <div className="dashboard-next-decoration" aria-hidden="true">✳</div>
    </section> : <section className="dashboard-next-event dashboard-next-empty">
      <div className="dashboard-next-copy">
        <span className="dashboard-overline">A FRESH START</span>
        <h2>{events.length ? "Your next date is ready to be planned." : "Every meaningful moment starts somewhere."}</h2>
        <p>{events.length ? "Your current events have no upcoming date. Update an event or add a new celebration." : "Create a private event workspace and bring your plans together in one place."}</p>
        <Link href={events.length ? "/dashboard/events" : "/dashboard/events/new"}>{events.length ? "Review your events →" : "Create your first event →"}</Link>
      </div>
      <div className="dashboard-next-decoration" aria-hidden="true">✳</div>
    </section>}

    <div className="dashboard-stat-grid">
      <article><span className="dashboard-stat-icon">✳</span><div><small>Active events</small><strong>{events.length}</strong><em>In this workspace</em></div></article>
      <article><span className="dashboard-stat-icon">♡</span><div><small>Active guest list</small><strong>{totals ? totals.totalGuests.toLocaleString() : "—"}</strong><em>Non-archived guest records</em></div></article>
      <article><span className="dashboard-stat-icon">✓</span><div><small>RSVP responses</small><strong>{totals ? totals.responsesReceived.toLocaleString() : "—"}</strong><em>Across active events</em></div></article>
      <article><span className="dashboard-stat-icon">♧</span><div><small>Confirmed seats</small><strong>{totals ? totals.confirmedSeats.toLocaleString() : "—"}</strong><em>Attending guests + plus-ones</em></div></article>
    </div>

    {!insights && events.length ? <div className="dashboard-data-notice" role="status">Guest and planning analytics are unavailable for this workspace role or could not be loaded. Event access remains available according to your assigned permissions.</div> : null}

    <div className="dashboard-insight-grid">
      <section className="dashboard-panel dashboard-rsvp-panel">
        <div className="dashboard-panel-heading">
          <div><span className="dashboard-overline">GUEST RESPONSE PULSE</span><h2>RSVP overview</h2></div>
          <span className="dashboard-panel-meta">{totals ? totals.responseRate + "% responded" : "Analytics unavailable"}</span>
        </div>
        {totals ? <>
          <div className="dashboard-rsvp-meter" role="img" aria-label={"RSVP overview: " + totals.attending + " attending, " + totals.declined + " declined, " + totals.undecided + " undecided, " + totals.awaitingResponse + " awaiting"}>
            <span className="meter-attending" style={{ width: percent(totals.attending) + "%" }} />
            <span className="meter-declined" style={{ width: percent(totals.declined) + "%" }} />
            <span className="meter-undecided" style={{ width: percent(totals.undecided) + "%" }} />
            <span className="meter-pending" style={{ width: percent(totals.awaitingResponse) + "%" }} />
          </div>
          <div className="dashboard-rsvp-legend">
            <div><i className="legend-attending" /><span>Attending</span><strong>{totals.attending}</strong></div>
            <div><i className="legend-declined" /><span>Declined</span><strong>{totals.declined}</strong></div>
            <div><i className="legend-undecided" /><span>Undecided</span><strong>{totals.undecided}</strong></div>
            <div><i className="legend-pending" /><span>Awaiting reply</span><strong>{totals.awaitingResponse}</strong></div>
          </div>
          <div className="dashboard-rsvp-foot"><span>{totals.activeInvitations.toLocaleString()} active invitation links</span><span>{totals.plusOneSeats.toLocaleString()} plus-one seats confirmed</span></div>
        </> : <div className="dashboard-analytics-empty"><strong>RSVP insights will appear here.</strong><p>Workspace roles with guest-management access can see response totals without exposing contact details in this dashboard.</p></div>}
      </section>

      <section className="dashboard-panel dashboard-quick-panel">
        <div className="dashboard-panel-heading"><div><span className="dashboard-overline">KEEP THINGS MOVING</span><h2>Quick actions</h2></div></div>
        <div className="dashboard-quick-links">
          <Link href="/dashboard/events/new"><span>＋</span><div><strong>Create an event</strong><small>Start a new celebration workspace</small></div><b>→</b></Link>
          <Link href="/dashboard/guests"><span>♡</span><div><strong>Manage guests</strong><small>Organize people and households</small></div><b>→</b></Link>
          <Link href="/dashboard/invitations"><span>✉</span><div><strong>Send invitations</strong><small>Issue secure links and review RSVPs</small></div><b>→</b></Link>
          <Link href="/dashboard/seating"><span>▦</span><div><strong>Open seating planner</strong><small>Arrange tables and assign seats</small></div><b>→</b></Link>
          {nextEvent ? <Link href={"/dashboard/events/" + encodeURIComponent(nextEvent.id) + "/timeline"}><span>◷</span><div><strong>Run of show</strong><small>Schedule event-day activities</small></div><b>→</b></Link> : null}
          {nextEvent ? <Link href={"/dashboard/events/" + encodeURIComponent(nextEvent.id) + "/checklist"}><span>✓</span><div><strong>Event checklist</strong><small>Assign tasks and track deadlines</small></div><b>→</b></Link> : null}
        </div>
      </section>
    </div>

    <section className="dashboard-panel dashboard-planning-panel">
      <div className="dashboard-panel-heading">
        <div><span className="dashboard-overline">EVENT READINESS</span><h2>Planning progress</h2></div>
        <Link href="/dashboard/events">View all events →</Link>
      </div>
      {planningEvents.length ? <div className="dashboard-planning-list">
        {planningEvents.map((event) => {
          const insight = insightsByEvent.get(event.id);
          const progress = insight?.readinessScore ?? 0;
          const nextStep = nextPlanningStep(event, insight);
          const steps = [
            { label: "Details", complete: Boolean(event.event_date && event.venue) },
            { label: "Guest list", complete: Boolean(insight?.guestCount) },
            { label: "Invitations", complete: Boolean(insight?.guestCount && insight.activeInvitations >= insight.guestCount) },
            { label: "Seating", complete: Boolean(insight?.seatingPlans) },
            { label: "Run of show", complete: Boolean(insight?.scheduleItems) },
            { label: "Checklist", complete: Boolean(insight?.tasksTotal && insight.tasksCompleted === insight.tasksTotal) },
          ];
          return <article className="dashboard-planning-event" key={event.id}>
            <div className="dashboard-planning-event-top">
              <div><small>{eventKindLabel(event.kind).toUpperCase()} · {formatEventDate(event.event_date)}</small><h3>{event.title}</h3><p>{event.venue || "Venue to be decided"}</p></div>
              <strong>{insight ? progress + "%" : "—"}</strong>
            </div>
            <div className="dashboard-progress-track"><span style={{ width: progress + "%" }} /></div>
            <div className="dashboard-step-list">{steps.map((step) => <span className={step.complete ? "complete" : ""} key={step.label}><i>{step.complete ? "✓" : "○"}</i>{step.label}</span>)}</div>
            <div className="dashboard-event-next"><span>{insight?.guestCount ? insight.guestCount + " guests · " + insight.activeInvitations + " active invites · " + insight.tasksCompleted + "/" + insight.tasksTotal + " tasks done" : "Guest and invitation details not started"}</span><Link href={nextStep.href}>{nextStep.label} →</Link></div>
          </article>;
        })}
      </div> : <div className="dashboard-analytics-empty"><strong>No event plans yet.</strong><p>Create an event to see its setup, guests, invitations, and seating progress here.</p><Link className="dash-button" href="/dashboard/events/new">＋ Create an event</Link></div>}
    </section>

    <div className="dashboard-secondary-stats">
      <article><span>▦</span><div><small>Seating plans</small><strong>{totals ? totals.eventsWithSeating : "—"}</strong><em>Events with a room chart</em></div></article>
      <article><span>▧</span><div><small>Published websites</small><strong>{totals ? totals.publishedWebsites : "—"}</strong><em>Host-approved public pages</em></div></article>
      <article><span>✉</span><div><small>Active invitations</small><strong>{totals ? totals.activeInvitations.toLocaleString() : "—"}</strong><em>Valid and not revoked</em></div></article>
      <article><span>◷</span><div><small>Scheduled moments</small><strong>{totals ? totals.scheduledMoments.toLocaleString() : "—"}</strong><em>{totals ? totals.eventsWithTimeline : "—"} events with a timeline</em></div></article>
    </div>
  </div>;
}
