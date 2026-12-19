
"use client";

import { useMemo, useState } from "react";
import { sampleGuests, statusLabel, type DemoGuestStatus } from "@/lib/seating-demo";

type Filter = "all" | DemoGuestStatus;

export default function GuestListPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All groups");

  const visible = useMemo(() => sampleGuests.filter((guest) => {
    const matchesStatus = filter === "all" || guest.status === filter;
    const matchesCategory = category === "All groups" || guest.category === category;
    const value = query.trim().toLowerCase();
    const matchesSearch = !value || guest.name.toLowerCase().includes(value) || guest.group.toLowerCase().includes(value);
    return matchesStatus && matchesCategory && matchesSearch;
  }), [filter, query, category]);

  const counts = {
    all: sampleGuests.length,
    confirmed: sampleGuests.filter((guest) => guest.status === "confirmed").length,
    pending: sampleGuests.filter((guest) => guest.status === "pending").length,
    declined: sampleGuests.filter((guest) => guest.status === "declined").length,
  };

  return <div className="dash-page guest-page">
    <div className="dash-heading">
      <div><div className="dash-eyebrow">THE PEOPLE WHO MAKE IT SPECIAL</div><h1>Your guest <em>list.</em></h1><p>A sample roster showing how guest groups and RSVP progress will come together.</p></div>
      <button className="dash-button" type="button" disabled title="Real guest records are not enabled in preview mode">＋ Add guest <small>COMING NEXT</small></button>
    </div>
    <div className="guest-preview-note"><span>ⓘ</span><p><strong>Sample data only.</strong> These are fictional example guests. Guest names and RSVP details are not saved or collected in this preview.</p></div>
    <div className="guest-stat-grid">
      <article><small>Total guests</small><strong>{counts.all}</strong></article>
      <article><small>Confirmed</small><strong>{counts.confirmed}</strong></article>
      <article><small>Awaiting RSVP</small><strong>{counts.pending}</strong></article>
      <article><small>Declined</small><strong>{counts.declined}</strong></article>
    </div>
    <section className="guest-list-panel">
      <div className="guest-panel-heading"><div><span className="dash-eyebrow">MAYA & DANIEL · SAMPLE WEDDING</span><h2>Guest directory</h2></div><span className="guest-panel-count">{visible.length} of {sampleGuests.length} guests</span></div>
      <div className="guest-toolbar">
        <label className="guest-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search names or groups" aria-label="Search guests"/></label>
        <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter guest group"><option>All groups</option><option>Family</option><option>Friends</option><option>Wedding party</option><option>Colleagues</option></select>
      </div>
      <div className="guest-filter-tabs" role="group" aria-label="Filter by RSVP status">
        {(["all", "confirmed", "pending", "declined"] as const).map((value) => <button type="button" key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{value === "all" ? "All guests" : statusLabel[value]} <span>{counts[value]}</span></button>)}
      </div>
      <div className="guest-table-wrap"><table className="guest-table">
        <thead><tr><th>GUEST</th><th>HOUSEHOLD / GROUP</th><th>CATEGORY</th><th>RSVP STATUS</th></tr></thead>
        <tbody>{visible.map((guest) => <tr key={guest.id}><td><div className="guest-name-cell"><span>{guest.name.split(" ").map((part) => part[0]).slice(0,2).join("")}</span><strong>{guest.name}</strong></div></td><td>{guest.group}</td><td>{guest.category}</td><td><span className={"rsvp-status status-" + guest.status}><i/>{statusLabel[guest.status]}</span></td></tr>)}</tbody>
      </table>{visible.length === 0 ? <div className="guest-no-results">No sample guests match those filters.</div> : null}</div>
      <div className="guest-table-footer">Showing fictional sample records · Real guest management will be connected to authenticated event data.</div>
    </section>
    <div className="guest-next-step"><div><strong>Ready to plan where everyone sits?</strong><p>Try the interactive seating canvas with this same fictional sample roster.</p></div><a href="/dashboard/seating">Open seating planner →</a></div>
  </div>;
}
