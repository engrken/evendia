
import Link from "next/link";
import { EventCreateForm } from "./event-form";

export default function NewEventPage() {
  return <div className="dash-page create-page">
    <div className="back-row"><Link href="/dashboard/events">← Back to my events</Link><span>EVENT SETUP · STEP 1 OF 1</span></div>
    <div className="create-heading"><div className="dash-eyebrow">A NEW REASON TO GATHER</div><h1>Let's make it <em>official.</em></h1><p>Start with a few details. You can shape the rest as your plans come together.</p></div>
    <EventCreateForm/>
    <p className="save-note">ⓘ Preview mode: this event is saved only in this browser. It is not uploaded or shared with guests.</p>
  </div>;
}
