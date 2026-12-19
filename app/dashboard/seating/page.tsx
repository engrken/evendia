
import Link from "next/link";

const tables = [
  ["Table 01", "eight seats", "one"], ["Table 02", "eight seats", "two"], ["Table 03", "eight seats", "three"],
  ["Table 04", "eight seats", "four"], ["Table 05", "eight seats", "five"],
];

export default function SeatingPlannerPage() {
  return <div className="dash-page roadmap-page"><div className="dash-eyebrow">A SEAT FOR EVERY STORY</div><h1>Make room for <em>everyone.</em></h1><p className="roadmap-lead">The visual seating planner will let you map a venue, position tables, and assign guests from the event's confirmed guest list.</p>
    <section className="seating-preview"><div className="seating-preview-heading"><b>RECEPTION FLOOR PLAN</b><span>ILLUSTRATIVE DESIGN</span></div><div className="seating-canvas"><div className="head-table">HEAD TABLE</div>{tables.map(([name,seats,pos])=><div key={name} className={"round-table table-" + pos}><b>{name}</b><small>{seats}</small></div>)}<div className="dance-floor">✧<small>DANCE FLOOR</small></div><div className="bar-label">BAR</div></div></section>
    <div className="roadmap-grid"><article><span>▦</span><h2>Design your venue</h2><p>Arrange round, square, banquet, and custom tables on an interactive floor plan.</p></article><article><span>↔</span><h2>Place every guest</h2><p>Assign people to tables or specific seats with capacity and household rules.</p></article><article><span>⇩</span><h2>Share clear reports</h2><p>Prepare a floor plan, seating list, and meal counts for coordinators and caterers.</p></article></div>
    <div className="roadmap-note"><b>Planner is a design preview</b><p>The diagram above is illustrative, not an interactive editor. The working canvas will be implemented after guest and RSVP records are available.</p></div>
    <Link href="/dashboard/events">← Return to your events</Link>
  </div>;
}
