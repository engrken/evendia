
import Link from "next/link";

export default function GuestListRoadmapPage() {
  return <div className="dash-page roadmap-page"><div className="dash-eyebrow">THE PEOPLE WHO MAKE IT SPECIAL</div><h1>Your guest list, <em>thoughtfully managed.</em></h1><p className="roadmap-lead">Guest management will connect households, individual guests, invitation status, plus-ones, and RSVP responses to the same event record.</p>
    <div className="roadmap-grid"><article><span>♡</span><h2>People & households</h2><p>Keep family groups, individual guests, and plus-ones organized together.</p></article><article><span>✉</span><h2>Invitations & RSVP</h2><p>Send personalized invitations and collect attendance, meal choices, and preferences.</p></article><article><span>⌕</span><h2>Guest list tools</h2><p>Import a spreadsheet, find duplicates, filter responses, and prepare reports.</p></article></div>
    <div className="roadmap-note"><b>Not connected yet</b><p>This preview does not collect or store guest information. Guest records and RSVP endpoints will be added after secure authentication and cloud persistence are configured.</p></div>
    <Link href="/dashboard/events">← Return to your events</Link>
  </div>;
}
