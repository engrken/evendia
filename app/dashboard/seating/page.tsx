
"use client";

import { useEffect, useMemo, useState, type DragEvent } from "react";
import Link from "next/link";
import { initialDemoTables, readDemoTables, sampleGuests, statusLabel, writeDemoTables, type DemoTable, type TableShape } from "@/lib/seating-demo";

function seatClass(shape: TableShape) {
  return shape === "round" ? "seat-shape-round" : shape === "sweetheart" ? "seat-shape-sweetheart" : "seat-shape-rectangle";
}

export default function SeatingPlannerPage() {
  const [tables, setTables] = useState<DemoTable[]>(initialDemoTables);
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("Drag a sample guest onto a table, or select a guest and then choose a table.");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTables(readDemoTables());
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) writeDemoTables(tables);
  }, [ready, tables]);

  const assignedIds = useMemo(() => new Set(tables.flatMap((table) => table.guestIds)), [tables]);
  const allUnassigned = sampleGuests.filter((guest) => !assignedIds.has(guest.id) && guest.status !== "declined");
  const unassigned = allUnassigned.filter((guest) => guest.name.toLowerCase().includes(search.trim().toLowerCase()));
  const seatedCount = assignedIds.size;
  const eligibleCount = sampleGuests.filter((guest) => guest.status !== "declined").length;
  const totalCapacity = tables.reduce((sum, table) => sum + table.capacity, 0);

  function assignGuest(guestId: string, tableId: string) {
    const target = tables.find((table) => table.id === tableId);
    if (!target) return;
    if (target.guestIds.includes(guestId)) { setSelectedGuestId(null); return; }
    if (target.guestIds.length >= target.capacity) { setMessage(target.name + " is full. Increase capacity or choose another table."); return; }
    setTables((current) => current.map((table) => ({
      ...table,
      guestIds: table.id === tableId ? [...table.guestIds, guestId] : table.guestIds.filter((id) => id !== guestId),
    })));
    const guest = sampleGuests.find((item) => item.id === guestId);
    setSelectedGuestId(null);
    setMessage((guest?.name ?? "Guest") + " assigned to " + target.name + ".");
  }

  function removeGuest(guestId: string, tableId: string) {
    setTables((current) => current.map((table) => table.id === tableId ? { ...table, guestIds: table.guestIds.filter((id) => id !== guestId) } : table));
    const guest = sampleGuests.find((item) => item.id === guestId);
    setMessage((guest?.name ?? "Guest") + " moved back to the unassigned list.");
  }

  function handleDrop(event: DragEvent<HTMLElement>, tableId: string) {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/evendia-guest");
    if (id) assignGuest(id, tableId);
  }

  function addTable() {
    if (tables.length >= 20) { setMessage("The preview supports up to 20 tables."); return; }
    const number = Math.max(0, ...tables.map((table) => Number(table.name.match(/^Table (\d+)$/)?.[1] ?? 0))) + 1;
    const id = "t-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    setTables((current) => [...current, { id, name: "Table " + String(number).padStart(2, "0"), shape: "round", capacity: 8, guestIds: [] }]);
    setMessage("Table " + String(number).padStart(2, "0") + " added.");
  }

  function updateShape(tableId: string, shape: TableShape) {
    setTables((current) => current.map((table) => table.id === tableId ? { ...table, shape } : table));
  }

  function updateCapacity(tableId: string, capacity: number) {
    const table = tables.find((item) => item.id === tableId);
    if (!table || capacity < table.guestIds.length) { setMessage("Capacity cannot be lower than the number of guests already assigned."); return; }
    setTables((current) => current.map((item) => item.id === tableId ? { ...item, capacity } : item));
  }

  function removeTable(tableId: string) {
    const table = tables.find((item) => item.id === tableId);
    if (!table) return;
    if (table.guestIds.length > 0) { setMessage("Move the guests off this table before removing it."); return; }
    setTables((current) => current.filter((item) => item.id !== tableId));
    setMessage(table.name + " removed.");
  }

  function resetPlan() {
    setTables(initialDemoTables.map((table) => ({ ...table, guestIds: [...table.guestIds] })));
    setSelectedGuestId(null);
    setMessage("The sample seating plan has been reset.");
  }

  function seatedNames(table: DemoTable) {
    return table.guestIds.map((id) => sampleGuests.find((guest) => guest.id === id)).filter((guest) => guest !== undefined);
  }

  return <div className="dash-page seating-page">
    <div className="dash-heading seating-heading">
      <div><div className="dash-eyebrow">A SEAT FOR EVERY STORY</div><h1>Make room for <em>everyone.</em></h1><p>Arrange the sample reception, then move guests between tables to explore the planner.</p></div>
      <div className="seating-heading-actions"><button type="button" className="dash-outline-button" onClick={resetPlan}>Reset sample plan</button><button type="button" className="dash-button" onClick={addTable}>＋ Add table</button></div>
    </div>
    <div className="guest-preview-note"><span>ⓘ</span><p><strong>Browser-only demo.</strong> All people are fictional. Table layouts and guest assignments are saved in this browser on this device only; they are not uploaded, synchronized, or shared.</p></div>
    <div className="seating-stats">
      <article><small>Guests seated</small><strong>{seatedCount}<span> / {eligibleCount}</span></strong></article>
      <article><small>Still unassigned</small><strong>{allUnassigned.length}</strong></article>
      <article><small>Tables</small><strong>{tables.length}</strong></article>
      <article><small>Total capacity</small><strong>{totalCapacity}</strong></article>
    </div>
    <div className="seating-workspace">
      <aside className="seating-guest-pool">
        <div className="seating-pool-heading"><div><span className="dash-eyebrow">SAMPLE GUEST LIST</span><h2>Unassigned</h2></div><span>{unassigned.length}</span></div>
        <label className="seating-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a guest" aria-label="Search unassigned guests"/></label>
        <p className="seating-helper">Drag a guest to a table, or select a guest then click a table.</p>
        <div className="seating-pool-list">
          {unassigned.map((guest) => <button type="button" draggable key={guest.id} className={"seating-guest-chip" + (selectedGuestId === guest.id ? " is-selected" : "")}
            onClick={() => { setSelectedGuestId(selectedGuestId === guest.id ? null : guest.id); setMessage(guest.name + " selected. Choose a table."); }}
            onDragStart={(event) => { event.dataTransfer.setData("text/evendia-guest", guest.id); event.dataTransfer.effectAllowed = "move"; }}>
            <span className="seating-guest-avatar">{guest.name.split(" ").map((part) => part[0]).slice(0,2).join("")}</span>
            <span className="seating-guest-info"><strong>{guest.name}</strong><small>{guest.group}</small></span>
            <i className={"guest-rsvp-dot dot-" + guest.status} title={statusLabel[guest.status]}/>
          </button>)}
          {unassigned.length === 0 ? <div className="seating-pool-empty">Everyone in this sample roster is seated or matches no search.</div> : null}
        </div>
        <div className="seating-pool-legend"><span><i className="dot-confirmed"/> Confirmed</span><span><i className="dot-pending"/> Awaiting RSVP</span></div>
      </aside>
      <section className="seating-canvas-panel">
        <div className="seating-canvas-toolbar"><div><strong>Reception floor plan</strong><small>Sample room · 24 m × 18 m</small></div><span>DESIGN PREVIEW</span></div>
        <div className="interactive-venue-canvas">
          <div className="venue-stage-object">HEAD TABLE</div><div className="venue-dance-object"><span>✧</span><small>DANCE FLOOR</small></div><div className="venue-bar-object">BAR</div><div className="venue-entrance-object">ENTRANCE</div>
          <div className="venue-table-grid">
            {tables.map((table) => <article key={table.id} role="group" tabIndex={0}
              className={"planner-table " + seatClass(table.shape) + (selectedGuestId ? " can-accept-guest" : "")}
              onKeyDown={(event) => { if ((event.key === "Enter" || event.key === " ") && selectedGuestId) { event.preventDefault(); assignGuest(selectedGuestId, table.id); } }}
              onDragOver={(event) => event.preventDefault()} onDrop={(event) => handleDrop(event, table.id)}
              onClick={() => selectedGuestId && assignGuest(selectedGuestId, table.id)}
              aria-label={table.name + ", " + table.guestIds.length + " of " + table.capacity + " seats. Select and press Enter to assign the selected guest."}>
              <div className="planner-table-core"><strong>{table.name.replace("Table ", "")}</strong><small>{table.guestIds.length}/{table.capacity}</small></div>
              <div className="planner-table-guests">
                {seatedNames(table).slice(0, 4).map((guest) => <button type="button" key={guest.id} title={"Remove " + guest.name} onClick={(event) => { event.stopPropagation(); removeGuest(guest.id, table.id); }}>{guest.name.split(" ")[0]} ×</button>)}
                {table.guestIds.length > 4 ? <span>+{table.guestIds.length - 4}</span> : null}
                {table.guestIds.length === 0 ? <span className="drop-hint">Drop guests here</span> : null}
              </div>
              <div className="planner-table-settings">
                <label><span className="sr-only">Table shape</span><select value={table.shape} onChange={(event) => updateShape(table.id, event.target.value as TableShape)} onClick={(event) => event.stopPropagation()}><option value="round">Round</option><option value="rectangle">Rectangle</option><option value="banquet">Banquet</option><option value="sweetheart">Sweetheart</option></select></label>
                <label><span className="sr-only">Table capacity</span><select value={table.capacity} onChange={(event) => updateCapacity(table.id, Number(event.target.value))} onClick={(event) => event.stopPropagation()}>{[2,4,6,8,10,12,14,16].map((count) => <option key={count} value={count}>{count} seats</option>)}</select></label>
                <button type="button" title="Remove empty table" onClick={(event) => { event.stopPropagation(); removeTable(table.id); }}>×</button>
              </div>
            </article>)}
          </div>
        </div>
        <div className="seating-canvas-status" role="status" aria-live="polite"><span>ⓘ</span>{ready ? message : "Restoring your sample seating plan…"}</div>
      </section>
    </div>
    <div className="seating-bottom-note"><strong>What this prototype demonstrates</strong><p>Guest assignment, table capacity, table shape, add/remove table, and an unassigned guest pool. The production planner will add account-backed charts, room dimensions, snapping, zoom, seat-level assignment, undo/redo, version history, and PDF exports.</p><Link href="/dashboard/guests">View sample guest directory →</Link></div>
  </div>;
}
