"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";

export type ExplorerView =
  | "overview" | "events" | "website" | "guests" | "seating" | "checklist" | "timeline"
  | "client" | "invitation" | "admin" | "verification" | "privacy" | "support";

const navigation: { label: string; items: { id: ExplorerView; title: string; icon: string }[] }[] = [
  { label: "ORGANIZER WORKSPACE", items: [
    { id: "overview", title: "Overview", icon: "⌂" },
    { id: "events", title: "My events", icon: "✳" },
    { id: "website", title: "Event website studio", icon: "▧" },
    { id: "guests", title: "Guests, invitations & RSVP", icon: "♡" },
    { id: "seating", title: "Seating planner", icon: "▦" },
    { id: "checklist", title: "Planning checklist", icon: "✓" },
    { id: "timeline", title: "Event timeline", icon: "◷" },
  ]},
  { label: "SHARED EVENT PORTALS", items: [
    { id: "client", title: "Client portal", icon: "◇" },
    { id: "invitation", title: "Guest invitation", icon: "✉" },
  ]},
  { label: "PLATFORM OPERATIONS", items: [
    { id: "admin", title: "Admin overview", icon: "✦" },
    { id: "verification", title: "Business verification", icon: "✓" },
    { id: "privacy", title: "Privacy & data rights", icon: "⌕" },
    { id: "support", title: "Support & safety", icon: "?" },
  ]},
];

const sampleGuests = [
  { name: "Emma Bennett", group: "Bennett family", rsvp: "Attending", seat: "Table 01" },
  { name: "Liam Bennett", group: "Bennett family", rsvp: "Attending", seat: "Table 01" },
  { name: "Ava Morgan", group: "Wedding party", rsvp: "Attending", seat: "Table 02" },
  { name: "Ethan Brooks", group: "College friends", rsvp: "Awaiting", seat: "Unassigned" },
  { name: "Sofia Reyes", group: "Reyes family", rsvp: "Awaiting", seat: "Table 04" },
  { name: "Noah Carter", group: "College friends", rsvp: "Declined", seat: "—" },
  { name: "Olivia Parker", group: "Friends", rsvp: "Attending", seat: "Table 03" },
];

const tables = [
  { name: "Table 01", seats: 8, assigned: 7 },
  { name: "Table 02", seats: 8, assigned: 8 },
  { name: "Table 03", seats: 8, assigned: 6 },
  { name: "Table 04", seats: 8, assigned: 5 },
  { name: "Table 05", seats: 8, assigned: 4 },
];

const titles: Record<ExplorerView, string> = {
  overview: "Your event workspace",
  events: "Events, all in one place",
  website: "Event website studio",
  guests: "Guests, invitations & RSVPs",
  seating: "Visual seating planner",
  checklist: "Event planning checklist",
  timeline: "Event timeline & run-of-show",
  client: "Client portal",
  invitation: "A guest's invitation",
  admin: "Platform control room",
  verification: "Business verification",
  privacy: "Privacy & data rights",
  support: "Support & safety",
};

function SectionTitle({ eyebrow, title, description }: { eyebrow: string; title: ReactNode; description: string }) {
  return <div className="explore-heading"><div className="explore-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>;
}

function Metric({ icon, value, label, note }: { icon: string; value: string; label: string; note?: string }) {
  return <article className="explore-metric"><span>{icon}</span><div><strong>{value}</strong><small>{label}</small>{note ? <em>{note}</em> : null}</div></article>;
}

function Status({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" }) {
  return <span className={"explore-status status-" + tone}><i />{children}</span>;
}

function ModuleCard({ icon, title, description, action, onClick }: { icon: string; title: string; description: string; action: string; onClick: () => void }) {
  return <button type="button" className="explore-module-card" onClick={onClick}><span className="explore-module-icon">{icon}</span><span className="explore-module-copy"><strong>{title}</strong><small>{description}</small><em>{action} →</em></span></button>;
}

export function PublicExplorer({ initialView }: { initialView: ExplorerView }) {
  const [view, setView] = useState<ExplorerView>(initialView);
  const [guestFilter, setGuestFilter] = useState("");
  const [guestTab, setGuestTab] = useState<"guests" | "invitations">("guests");
  const [selectedTable, setSelectedTable] = useState("Table 03");
  const [sampleRsvp, setSampleRsvp] = useState("Awaiting response");
  const [completedChecklist, setCompletedChecklist] = useState<string[]>(["venue","guest-list","invitations"]);
  const [completedTimelineItems, setCompletedTimelineItems] = useState<string[]>(["setup","ceremony"]);
  const [rsvpMessage, setRsvpMessage] = useState("");

  const filteredGuests = useMemo(
    () => sampleGuests.filter((guest) => (guest.name + " " + guest.group).toLowerCase().includes(guestFilter.toLowerCase())),
    [guestFilter],
  );

  const open = (next: ExplorerView) => {
    setView(next);
    setRsvpMessage("");
  };

  return <main className="explore-app">
    <aside className="explore-sidebar">
      <a className="explore-brand" href="/"><span>✳</span> evendia</a>
      <div className="explore-sidebar-label">PUBLIC SYSTEM WALKTHROUGH</div>
      <div className="explore-sidebar-badge"><i /> NO ACCOUNT NEEDED</div>
      {navigation.map((group) => <section className="explore-nav-group" key={group.label}>
        <div className="explore-nav-label">{group.label}</div>
        <nav aria-label={group.label}>{group.items.map((item) => <button type="button" key={item.id} className={"explore-nav-item" + (view === item.id ? " active" : "")} onClick={() => open(item.id)}><span>{item.icon}</span>{item.title}</button>)}</nav>
      </section>)}
      <div className="explore-sidebar-bottom"><span>✦</span><strong>Made for meaningful moments.</strong><small>Plan. Celebrate. Remember.</small><a href="/privacy">Privacy Notice</a></div>
    </aside>

    <section className="explore-main">
      <header className="explore-topbar">
        <div className="explore-breadcrumb"><span>Evendia</span><i>/</i><strong>{titles[view]}</strong></div>
        <div className="explore-topbar-right"><Status tone="success">PUBLIC DEMO</Status><a href="/">Visit landing page ↗</a></div>
      </header>
      <div className="explore-preview-banner"><span>ⓘ</span><p><strong>Interactive showcase using fictional sample data.</strong> Nothing here connects to a customer account, saves to the production database, sends invitations, or changes platform settings.</p></div>

      <div className="explore-content">
        {view === "overview" ? <>
          <SectionTitle eyebrow="ORGANIZER EXPERIENCE · SAMPLE WORKSPACE" title={<>Good things are <em>taking shape.</em></>} description="Explore an event from first setup through guest invitations, RSVPs, seating, and event-day coordination."/>
          <div className="explore-hero-panel"><div><span>YOUR SAMPLE CELEBRATION</span><h2>Emma & Liam</h2><p>A day to remember · June 12, 2027 · The Garden Pavilion</p><button type="button" onClick={() => open("events")}>Open event workspace →</button></div><div className="explore-hero-flower">✳</div><div className="explore-hero-watermark">E + L</div></div>
          <div className="explore-metrics"><Metric icon="✳" value="1" label="Sample event" note="Fictional workspace"/><Metric icon="♡" value="128" label="Sample guests" note="Illustrative volume"/><Metric icon="✓" value="86" label="RSVPs received" note="Sample responses"/><Metric icon="▦" value="12" label="Tables planned" note="Illustrative plan"/></div>
          <section className="explore-dashboard-panel">
            <div className="explore-dashboard-header"><div><span>ADVANCED ORGANIZER DASHBOARD</span><h2>Planning pulse</h2></div><Status tone="warning">FICTIONAL METRICS</Status></div>
            <div className="explore-dashboard-grid">
              <article className="explore-dashboard-rsvp">
                <small>RSVP RESPONSE BREAKDOWN</small>
                <div className="explore-dashboard-meter" role="img" aria-label="Sample responses: 57 attending, 7 declined, 22 undecided, 42 awaiting">
                  <i className="sample-attending"/><i className="sample-declined"/><i className="sample-undecided"/><i className="sample-pending"/>
                </div>
                <div className="explore-dashboard-legend"><span><i className="sample-attending"/>Attending <b>57</b></span><span><i className="sample-declined"/>Declined <b>7</b></span><span><i className="sample-undecided"/>Undecided <b>22</b></span><span><i className="sample-pending"/>Awaiting <b>42</b></span></div>
                <p>86 of 128 guests have responded · 67% response coverage</p>
              </article>
              <article className="explore-dashboard-readiness">
                <small>EVENT READINESS</small>
                <div><span className="sample-done">✓</span><strong>Event details</strong><em>Complete</em></div>
                <div><span className="sample-done">✓</span><strong>Guest directory</strong><em>128 guests</em></div>
                <div><span className="sample-done">✓</span><strong>Invitation links</strong><em>128 active</em></div>
                <div><span className="sample-pending-dot">○</span><strong>Seating assignments</strong><em>In progress</em></div>
              </article>
              <article className="explore-dashboard-actions">
                <small>QUICK ACTIONS</small>
                <button type="button" onClick={() => open("guests")}>Review guest responses <b>→</b></button>
                <button type="button" onClick={() => open("seating")}>Continue seating plan <b>→</b></button>
                <button type="button" onClick={() => open("website")}>Open website studio <b>→</b></button>
              </article>
            </div>
            <p className="explore-dashboard-disclaimer">Sample dashboard only. The figures above are illustrative and do not represent a real organizer account.</p>
          </section>
          <div className="explore-section-row"><div><span>EXPLORE THE WORKFLOW</span><h2>One event, connected tools.</h2></div><Status tone="warning">DEMO CONTENT</Status></div>
          <div className="explore-module-grid">
            <ModuleCard icon="▧" title="Event website" description="Build a polished public event page with templates and host-approved details." action="Open website studio" onClick={() => open("website")}/>
            <ModuleCard icon="♡" title="Guest directory & RSVP" description="Organize households, guest categories, invitation links, and responses." action="View sample guest list" onClick={() => open("guests")}/>
            <ModuleCard icon="▦" title="Seating planner" description="Arrange tables, assign guests, check capacity, and prepare print packs." action="Explore the floor plan" onClick={() => open("seating")}/>
            <ModuleCard icon="✓" title="Planning checklist" description="Track tasks, priorities, deadlines, and team assignments with a retained activity trail." action="Open the checklist" onClick={() => open("checklist")}/>
            <ModuleCard icon="◷" title="Event timeline" description="Create a chronological run-of-show, assign cues, connect tasks, and print a team schedule." action="Preview the run-of-show" onClick={() => open("timeline")}/>
            <ModuleCard icon="◇" title="Client access" description="Give an assigned client a restricted, read-only event brief." action="Open client portal" onClick={() => open("client")}/>
            <ModuleCard icon="✉" title="Guest experience" description="See what a private invitation and RSVP response can look like." action="Open guest invitation" onClick={() => open("invitation")}/>
            <ModuleCard icon="✦" title="Platform operations" description="Explore trust, verification, privacy, support, and safety workflows." action="Open admin overview" onClick={() => open("admin")}/>
          </div>
        </> : null}

        {view === "events" ? <>
          <SectionTitle eyebrow="ORGANIZER WORKSPACE" title={<>Your celebrations, <em>organized.</em></>} description="The organizer workspace brings event details and planning tools together under a private workspace and role-based team."/>
          <div className="explore-event-card"><div className="explore-event-art"><span>♡</span><small>WEDDING · SAMPLE</small></div><div className="explore-event-details"><Status tone="success">ACTIVE · SAMPLE</Status><h2>Emma & Liam</h2><p>June 12, 2027 · The Garden Pavilion</p><p className="explore-muted">A fictional wedding workspace used to demonstrate Evendia's planning modules.</p><div className="explore-event-actions"><button type="button" onClick={() => open("website")}>Website studio</button><button type="button" onClick={() => open("guests")}>Guest management</button><button type="button" onClick={() => open("seating")}>Seating planner</button></div></div></div>
          <div className="explore-note"><strong>Workspace structure</strong><p>Owners and administrators manage workspace settings and invitations. Planner, editor, and viewer roles can be scoped to permitted tools. Membership and event access are checked server-side in the live application.</p></div>
        </> : null}

        {view === "website" ? <>
          <SectionTitle eyebrow="EVENT WEBSITE STUDIO" title={<>A welcome that feels <em>like you.</em></>} description="Explore the visual structure of a host-approved event website. The live builder supports draft, preview, publish, and unpublish controls."/>
          <div className="explore-browser"><div className="explore-browser-bar"><i/><i/><i/><span>evendia.app / sample-celebration</span><Status>PREVIEW</Status></div><div className="explore-site-preview"><div className="explore-site-ornament">✳</div><span>YOU ARE INVITED</span><h2>Emma <em>&</em> Liam</h2><div className="explore-site-rule"/><p className="explore-site-date">SATURDAY · JUNE 12, 2027</p><p className="explore-site-venue">THE GARDEN PAVILION</p><p>We would be delighted to have you join us as we celebrate a new chapter together.</p><small>MADE WITH EVENDIA</small></div></div>
          <div className="explore-feature-strip"><div><strong>Template choices</strong><small>Editorial, garden, and classic layouts</small></div><div><strong>Host-controlled publishing</strong><small>Private drafts and explicit cover-image consent</small></div><div><strong>Share-ready pages</strong><small>Social preview metadata and privacy-conscious indexing defaults</small></div></div>
        </> : null}

        {view === "guests" ? <>
          <SectionTitle eyebrow="GUEST MANAGEMENT" title={<>Every guest, thoughtfully <em>considered.</em></>} description="See the sample guest directory, invitation statuses, response summaries, and the event-specific RSVP workflow."/>
          <div className="explore-metrics compact"><Metric icon="♡" value="128" label="Guest records"/><Metric icon="✓" value="86" label="Attending"/><Metric icon="◷" value="28" label="Awaiting"/><Metric icon="—" value="14" label="Declined"/></div>
          <div className="explore-panel"><div className="explore-panel-header"><div><span>EMMA & LIAM · SAMPLE EVENT</span><h2>Guest records</h2></div><Status tone="warning">FICTIONAL DATA</Status></div><div className="explore-tabs"><button type="button" className={guestTab==="guests"?"active":""} onClick={() => setGuestTab("guests")}>Guest list</button><button type="button" className={guestTab==="invitations"?"active":""} onClick={() => setGuestTab("invitations")}>Invitations & RSVP</button></div>
            <div className="explore-table-toolbar"><input value={guestFilter} onChange={(event) => setGuestFilter(event.target.value)} placeholder="Filter sample guests…" aria-label="Filter sample guests"/><span>{filteredGuests.length} example rows</span></div>
            <div className="explore-table-wrap"><table><thead><tr><th>GUEST</th><th>HOUSEHOLD / GROUP</th><th>{guestTab==="guests"?"ASSIGNMENT":"RESPONSE"}</th><th>STATUS</th></tr></thead><tbody>{filteredGuests.map((guest) => <tr key={guest.name}><td><strong>{guest.name}</strong></td><td>{guest.group}</td><td>{guestTab==="guests"?guest.seat:(guest.rsvp==="Awaiting"?"Invitation pending":"Invitation opened")}</td><td><Status tone={guest.rsvp==="Attending"?"success":guest.rsvp==="Awaiting"?"warning":"neutral"}>{guest.rsvp}</Status></td></tr>)}</tbody></table></div>
            <p className="explore-panel-footnote">The live system supports household grouping, CSV import, secure per-guest links, response history, plus-one handling, and privacy-conscious exports. These controls are not connected in this public demo.</p>
          </div>
        </> : null}

        {view === "seating" ? <>
          <SectionTitle eyebrow="VISUAL SEATING PLANNER" title={<>Make room for <em>everyone.</em></>} description="Explore the sample floor plan, table capacity, guest assignment overview, and print-ready coordination concepts."/>
          <div className="explore-seating-layout"><div className="explore-floorplan"><div className="explore-floor-title"><span>RECEPTION FLOOR PLAN</span><small>ILLUSTRATIVE · NOT SAVED</small></div><div className="explore-stage">HEAD TABLE · EMMA & LIAM</div><div className="explore-table-grid">{tables.map((table) => <button key={table.name} type="button" className={"explore-round-table" + (selectedTable===table.name?" selected":"")} onClick={() => setSelectedTable(table.name)}><strong>{table.name.replace("Table ","")}</strong><small>{table.assigned}/{table.seats} seats</small></button>)}</div><div className="explore-dance-floor">✧<small>DANCE FLOOR</small></div><div className="explore-bar">BAR</div></div><div className="explore-side-panel"><span>SELECTED TABLE</span><h2>{selectedTable}</h2><p>Capacity and seating summary for the selected sample table.</p>{tables.filter((table)=>table.name===selectedTable).map((table)=><div className="explore-capacity" key={table.name}><strong>{table.assigned} / {table.seats}</strong><span>seats assigned</span><div><i style={{width:(table.assigned/table.seats*100)+"%"}}/></div><small>{table.seats-table.assigned} seats remaining</small></div>)}<div className="explore-side-note">Live planner tools include drag-and-drop table placement, capacity guards, household grouping, assignment history, version restore, and print packs.</div></div></div>
        </> : null}

        {view === "checklist" ? <>
          <SectionTitle eyebrow="EVENT PLANNING · SAMPLE TASK BOARD" title={<>The details behind <em>the day.</em></>} description="A shared task list helps the planning team divide responsibilities, keep deadlines visible, and see what still needs attention."/>
          <div className="explore-checklist-summary"><div><strong>{completedChecklist.length}</strong><span>of 6 tasks complete</span></div><div className="explore-checklist-progress"><i style={{width:(completedChecklist.length/6*100)+"%"}}/></div><Status tone="warning">SAMPLE WORKSPACE</Status></div>
          <div className="explore-checklist-board"><div className="explore-checklist-board-heading"><div><span>EMMA & LIAM · JUNE 12, 2027</span><h2>Planning tasks</h2></div><span>6 SAMPLE TASKS</span></div>
            {[
              {id:"venue",title:"Confirm ceremony venue",category:"Venue",priority:"High",due:"Jan 15, 2027",owner:"Emma Bennett"},
              {id:"guest-list",title:"Review the final guest list",category:"Guests",priority:"Urgent",due:"Mar 01, 2027",owner:"Liam Bennett"},
              {id:"invitations",title:"Send invitation links",category:"Invitations",priority:"High",due:"Mar 15, 2027",owner:"Ava Morgan"},
              {id:"catering",title:"Approve menu and dietary notes",category:"Catering",priority:"Normal",due:"Apr 10, 2027",owner:"Emma Bennett"},
              {id:"seating",title:"Finalize seating assignments",category:"Seating",priority:"Normal",due:"May 20, 2027",owner:"Liam Bennett"},
              {id:"run-show",title:"Confirm event-day run of show",category:"Event day",priority:"High",due:"Jun 01, 2027",owner:"Ava Morgan"}
            ].map(task=><article className={"explore-checklist-task"+(completedChecklist.includes(task.id)?" is-done":"")} key={task.id}>
              <button type="button" aria-pressed={completedChecklist.includes(task.id)} onClick={()=>setCompletedChecklist(current=>current.includes(task.id)?current.filter(item=>item!==task.id):[...current,task.id])}>{completedChecklist.includes(task.id)?"✓":"○"}</button>
              <div><strong>{task.title}</strong><small>{task.category} · {task.priority} priority</small></div><span>{task.due}</span><em>{task.owner}</em>
            </article>)}
          </div>
          <p className="explore-checklist-disclaimer">All tasks and names are fictional. Checking a task changes only this browser preview; it does not create a real event record or notify a teammate.</p>
        </> : null}

        {view === "timeline" ? <>
          <SectionTitle eyebrow="EVENT DAY · SAMPLE RUN-OF-SHOW" title={<>Every moment, <em>in order.</em></>} description="A shared run-of-show gives the team one agreed timeline for arrivals, cues, transitions, and the key moments of the event."/>
          <div className="explore-timeline-summary"><div><strong>{completedTimelineItems.length}</strong><span>of 5 activities completed</span></div><div className="explore-timeline-progress"><i style={{width:(completedTimelineItems.length/5*100)+"%"}}/></div><Status tone="warning">FICTIONAL SAMPLE</Status></div>
          <div className="explore-timeline-board">
            <div className="explore-timeline-board-heading"><div><span>EMMA & LIAM · SATURDAY, JUNE 12, 2027</span><h2>Wedding day schedule</h2></div><span>LOCAL EVENT TIME · ASIA/MANILA</span></div>
            {[
              {id:"setup",time:"08:00 AM",title:"Venue preparation and supplier arrival",category:"Preparation",owner:"Ava Morgan",location:"Garden Pavilion",cue:"Confirm decor, sound check, and table layout."},
              {id:"ceremony",time:"10:00 AM",title:"Guest arrival and ceremony seating",category:"Ceremony",owner:"Liam Bennett",location:"Garden Chapel",cue:"Welcome guests and guide family members to reserved rows."},
              {id:"vows",time:"10:30 AM",title:"Ceremony and exchange of vows",category:"Key moment",owner:"Emma Bennett",location:"Garden Chapel",cue:"Coordinate music cue, officiant, and processional."},
              {id:"meal",time:"12:00 PM",title:"Reception lunch and speeches",category:"Reception",owner:"Ava Morgan",location:"Grand Hall",cue:"Release tables, confirm dietary meals, and announce speakers."},
              {id:"photos",time:"02:00 PM",title:"Family portraits and group photographs",category:"Photography",owner:"Liam Bennett",location:"Garden Courtyard",cue:"Call family groups in the agreed order."}
            ].map(item=><article className={"explore-timeline-item"+(completedTimelineItems.includes(item.id)?" is-complete":"")} key={item.id}>
              <div className="explore-timeline-time">{item.time}</div>
              <div className="explore-timeline-content"><div><strong>{item.title}</strong><small>{item.category} · {item.location}</small></div><p>{item.cue}</p><em>Responsible: {item.owner}</em></div>
              <button type="button" aria-pressed={completedTimelineItems.includes(item.id)} onClick={()=>setCompletedTimelineItems(current=>current.includes(item.id)?current.filter(id=>id!==item.id):[...current,item.id])}>{completedTimelineItems.includes(item.id)?"✓":"Mark done"}</button>
            </article>)}
          </div>
          <p className="explore-timeline-disclaimer">All activities, times, and names are fictional. Updating a status changes only this browser preview; it does not create a production schedule or notify a teammate.</p>
        </> : null}

        {view === "client" ? <>
          <SectionTitle eyebrow="EVENT CLIENT PORTAL" title={<>Your event, <em>all in one place.</em></>} description="The client experience is a separate, event-scoped portal. It is intentionally read-only and does not expose the organizer's guest management or internal workspace."/>
          <div className="explore-client-card"><div className="explore-client-top"><span>EVENDIA · CLIENT SPACE</span><Status tone="success">READ-ONLY CONCEPT</Status></div><h2>Emma & Liam's wedding</h2><p>Saturday, June 12, 2027</p><p>The Garden Pavilion</p><div className="explore-client-columns"><article><span>EVENT BRIEF</span><strong>Celebration details</strong><small>Schedule, venue information, host notes, and approved event details.</small></article><article><span>PLANNING STATUS</span><strong>Looking lovely</strong><small>A high-level view of shared planning information, without private guest records.</small></article></div><div className="explore-client-boundary"><strong>Access boundary</strong><p>In the live application, the organizer explicitly assigns a client account to an active event. Revoked assignments no longer grant access.</p></div></div>
        </> : null}

        {view === "invitation" ? <>
          <SectionTitle eyebrow="GUEST-FACING EXPERIENCE" title={<>A personal invitation to <em>remember.</em></>} description="Guests use their private invitation link. No account is required for guest RSVP, and each link is limited to the invited guest."/>
          <div className="explore-invitation-card"><div className="explore-invite-flower">✳</div><span>YOU ARE INVITED</span><h2>Emma & Liam</h2><div className="explore-site-rule"/><p className="explore-salutation">Dear Sofia,</p><p>We would be delighted to have you join us for this special gathering.</p><div className="explore-invite-details"><div><small>DATE</small><strong>June 12, 2027</strong></div><div><small>LOCATION</small><strong>The Garden Pavilion</strong></div></div><div className="explore-rsvp-box"><span>YOUR SAMPLE RSVP</span><strong>{sampleRsvp}</strong><div><button type="button" onClick={() => {setSampleRsvp("Joyfully accepting");setRsvpMessage("Your sample RSVP changed in this demo only. No response was sent or stored.");}}>Joyfully accept</button><button type="button" onClick={() => {setSampleRsvp("Unable to attend");setRsvpMessage("Your sample RSVP changed in this demo only. No response was sent or stored.");}}>Decline</button></div>{rsvpMessage?<small role="status">{rsvpMessage}</small>:null}</div><p className="explore-panel-footnote">This is a public illustration, not a real invitation. The buttons above only change the local preview state.</p></div>
        </> : null}

        {view === "admin" ? <>
          <SectionTitle eyebrow="PLATFORM CONTROL ROOM" title={<>Steward the platform <em>with care.</em></>} description="The platform-admin portal has its own global authorization boundary and is separate from workspace owners and event clients."/>
          <div className="explore-admin-note"><strong>Illustrative administrator view</strong><p>There are no public admin controls in this showcase. The real platform queues remain restricted to explicitly granted administrators with authenticator (AAL2) verification.</p></div>
          <div className="explore-admin-grid">{[
            ["01","Tenant directory","Workspace discovery, membership summaries, and tenant status."],
            ["02","Business verification","Private supporting-document review and auditable decisions."],
            ["03","Administrator access","Explicit grant/revoke controls and privileged-access audit history."],
            ["04","Privacy & data rights","Workspace, guest, and client request handling."],
            ["05","Support and moderation","Private case management, internal notes, and escalation."],
            ["06","Guest safety reports","Invitation-bound and public visitor safety report review."],
          ].map((item)=><article key={item[0]}><span>{item[0]}</span><h3>{item[1]}</h3><p>{item[2]}</p></article>)}</div>
        </> : null}

        {view === "verification" ? <>
          <SectionTitle eyebrow="TENANT TRUST & VERIFICATION" title={<>Trust is built with <em>care.</em></>} description="Explore how an organizer can submit business identity details and supporting documents for platform review."/>
          <div className="explore-workflow"><div><span>01</span><strong>Tenant submission</strong><p>Workspace owners or administrators submit business details and permitted supporting evidence.</p></div><div><span>02</span><strong>Private review</strong><p>Authorized platform administrators inspect documents through restricted, short-lived access.</p></div><div><span>03</span><strong>Audited decision</strong><p>Approval, rejection, or requests for clarification are recorded with a reason and review history.</p></div></div>
          <div className="explore-note"><strong>Privacy by design</strong><p>Verification documents are stored in a private bucket. Public visitors and ordinary workspace members cannot browse these files.</p></div>
        </> : null}

        {view === "privacy" ? <>
          <SectionTitle eyebrow="PRIVACY & DATA RIGHTS" title={<>Respecting the people behind <em>every event.</em></>} description="Explore the request lifecycle for guests, clients, workspace owners, and platform operators."/>
          <div className="explore-privacy-grid">{[
            ["Access","A person may request information about personal data held in the relevant event or workspace context."],
            ["Correction","Requests to correct inaccurate or incomplete records are routed to the responsible organizer or operator."],
            ["Erasure / restriction","Requests are reviewed with identity, authority, retention, and legal-hold checks before any approved action."],
            ["Portability","Approved exports are scoped and delivered securely; the request status is auditable."],
          ].map((item)=><article key={item[0]}><span>DATA RIGHTS</span><h3>{item[0]}</h3><p>{item[1]}</p></article>)}</div>
          <div className="explore-note"><strong>Important</strong><p>Submitting or reviewing a request is not itself a deletion, export, or correction. The live workflow records decisions and requires authorized execution and verification.</p></div>
        </> : null}

        {view === "support" ? <>
          <SectionTitle eyebrow="IN-APP SUPPORT & SAFETY" title={<>Help when it <em>matters.</em></>} description="Evendia includes private support conversations and safety-report review paths without relying on outbound email delivery."/>
          <div className="explore-support-grid"><article><span>01</span><h3>Organizer & client support</h3><p>Private support cases with workspace or assigned-event context, requester-only access, and case history.</p></article><article><span>02</span><h3>Guest safety reporting</h3><p>Invitation-verified reporting is tied to an active invitation and protected with rate limits.</p></article><article><span>03</span><h3>Public visitor reporting</h3><p>Public reports require a verified anti-bot challenge and do not request personal contact details.</p></article><article><span>04</span><h3>Platform review</h3><p>Privileged review, internal notes, priority changes, and audit history are kept behind AAL2.</p></article></div>
          <div className="explore-note"><strong>Current demo limitation</strong><p>No messages, safety reports, or support cases can be submitted from this showcase. Live public visitor reporting remains fail-closed until its production Turnstile secret is configured and tested.</p></div>
        </> : null}
      </div>

      <footer className="explore-footer"><span>EVENDIA · PUBLIC SYSTEM PREVIEW</span><span>All names, counts, and event details shown here are fictional.</span><a href="/terms">Terms of Service</a></footer>
    </section>
  </main>;
}
