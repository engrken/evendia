import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentEvent, getCurrentUserId } from "@/lib/supabase/data";
import { loadAllRows } from "@/lib/supabase/pagination";
import { buildCateringSummary, getSeatingRsvpStatus } from "@/lib/seating/reports";
import type { SeatingReportAssignment, SeatingReportGuest, SeatingReportRsvp, SeatingReportTable } from "@/lib/seating/reports";
import { SeatingPrintControls } from "./print-controls";
import "./print-report.css";

export const metadata = {
  title: "Seating report | Evendia",
  robots: { index: false, follow: false },
};

const editableRoles = ["owner", "admin", "planner", "editor"] as const;

type ReportChart = { id: string; name: string; width_m: number; height_m: number };
type ReportGuest = SeatingReportGuest & { plus_one_allowed: boolean };
type ReportTable = SeatingReportTable & { shape: string; position_x: number; position_y: number };
type ReportRsvp = SeatingReportRsvp;

function guestName(guest: ReportGuest) {
  return (guest.first_name + " " + guest.last_name).trim();
}

function printDate(value: string | null) {
  if (!value) return "Date not set";
  const date = new Date(value + "T12:00:00");
  return Number.isNaN(date.getTime())
    ? "Date not set"
    : date.toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
}

function rsvpByGuestMap(rsvps: ReportRsvp[]) {
  return new Map(rsvps.map((rsvp) => [rsvp.guest_id, rsvp]));
}

export default async function SeatingPrintPage({
  params,
}: {
  params: Promise<{ eventId: string; report: string }>;
}) {
  const { eventId, report } = await params;
  if (report !== "coordinator" && report !== "caterer") notFound();

  const event = await getCurrentEvent(eventId);
  if (!event || event.archived_at) notFound();

  const context = await getCurrentUserId();
  if (!context) notFound();

  const { data: membership, error: membershipError } = await context.supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", event.workspace_id)
    .eq("user_id", context.userId)
    .maybeSingle();

  if (membershipError || !membership || !editableRoles.includes(membership.role as typeof editableRoles[number])) {
    notFound();
  }

  const [chartsResult, tablesResult, guestsResult, rsvpsResult, assignmentsResult] = await Promise.all([
    loadAllRows(async (from, to) => await context.supabase.from("event_seating_charts")
      .select("id,name,width_m,height_m").eq("event_id", eventId).order("created_at").order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_seating_tables")
      .select("id,chart_id,name,shape,capacity,position_x,position_y").eq("event_id", eventId).order("created_at").order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_guests")
      .select("id,first_name,last_name,guest_type,plus_one_allowed").eq("event_id", eventId)
      .is("archived_at", null).order("first_name").order("last_name").order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_guest_rsvps")
      .select("guest_id,response,plus_one_attending").eq("event_id", eventId).order("guest_id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_seating_assignments")
      .select("id,guest_id,table_id,seat_number").eq("event_id", eventId).order("created_at").order("id").range(from, to)),
  ]);

  const queryFailed = Boolean(
    chartsResult.error || tablesResult.error || guestsResult.error || rsvpsResult.error || assignmentsResult.error,
  );
  if (queryFailed) {
    return (
      <main className="seating-print-report">
        <p className="seating-print-kicker">EVENDIA · PRIVATE REPORT</p>
        <h1>Report unavailable</h1>
        <p>We could not load all seating records. No partial report has been produced.</p>
        <Link href={"/dashboard/events/" + encodeURIComponent(eventId) + "/seating"}>Return to the seating planner</Link>
      </main>
    );
  }

  const charts = (chartsResult.data ?? []) as ReportChart[];
  const tables = (tablesResult.data ?? []) as ReportTable[];
  const guests = (guestsResult.data ?? []) as ReportGuest[];
  const rsvps = (rsvpsResult.data ?? []) as ReportRsvp[];
  const assignments = (assignmentsResult.data ?? []) as (SeatingReportAssignment & { id: string })[];
  const guestById = new Map(guests.map((guest) => [guest.id, guest]));
  const rsvpByGuest = rsvpByGuestMap(rsvps);
  const tableById = new Map(tables.map((table) => [table.id, table]));
  const assignmentsByTable = new Map<string, typeof assignments>();
  for (const assignment of assignments) {
    if (!guestById.has(assignment.guest_id) || !tableById.has(assignment.table_id)) continue;
    const current = assignmentsByTable.get(assignment.table_id) ?? [];
    current.push(assignment);
    assignmentsByTable.set(assignment.table_id, current);
  }

  const assignedGuestIds = new Set(assignments
    .filter((assignment) => guestById.has(assignment.guest_id) && tableById.has(assignment.table_id))
    .map((assignment) => assignment.guest_id));
  const unassignedGuests = guests.filter((guest) =>
    !assignedGuestIds.has(guest.id) && getSeatingRsvpStatus(guest.id, rsvpByGuest) !== "declined",
  );
  const catering = buildCateringSummary(guests, rsvps, assignments, tables);
  const cateringByTable = new Map(catering.tables.map((table) => [table.tableId, table]));
  const cateringByRoom = new Map<string, { guests: number; plusOnes: number; covers: number }>();
  for (const table of tables) {
    const count = cateringByTable.get(table.id);
    const current = cateringByRoom.get(table.chart_id) ?? { guests: 0, plusOnes: 0, covers: 0 };
    current.guests += count?.confirmedGuests ?? 0;
    current.plusOnes += count?.plusOneCovers ?? 0;
    current.covers += count?.confirmedCovers ?? 0;
    cateringByRoom.set(table.chart_id, current);
  }

  const isCoordinator = report === "coordinator";
  return (
    <main className="seating-print-report">
      <SeatingPrintControls eventId={eventId} />
      <header className="seating-print-header">
        <p className="seating-print-kicker">EVENDIA · {isCoordinator ? "COORDINATOR SEATING PLAN" : "CATERING COUNT SHEET"}</p>
        <h1>{event.title}</h1>
        <p>{printDate(event.event_date)} · {event.venue || "Venue not set"}</p>
      </header>

      {isCoordinator ? (
        <>
          <div className="seating-print-summary">
            <div className="seating-print-stat"><span>Rooms</span><strong>{charts.length}</strong></div>
            <div className="seating-print-stat"><span>Tables</span><strong>{tables.length}</strong></div>
            <div className="seating-print-stat"><span>Assigned guests</span><strong>{assignedGuestIds.size}</strong></div>
            <div className="seating-print-stat"><span>Need seating</span><strong>{unassignedGuests.length}</strong></div>
          </div>

          {charts.length ? charts.map((chart) => {
            const roomTables = tables.filter((table) => table.chart_id === chart.id);
            return (
              <section className="seating-print-room" key={chart.id}>
                <h2>{chart.name}</h2>
                <p className="seating-print-subtitle">{chart.width_m} m × {chart.height_m} m · {roomTables.length} tables</p>
                <div
                  className="seating-print-map"
                  style={{ aspectRatio: chart.width_m + " / " + chart.height_m }}
                  aria-label={"Room layout for " + chart.name}
                >
                  <span className="seating-print-map-label">ROOM LAYOUT · NORTH ↑</span>
                  {roomTables.map((table) => {
                    const tableAssignments = assignmentsByTable.get(table.id) ?? [];
                    const reserved = tableAssignments.reduce((sum, assignment) =>
                      sum + 1 + (rsvpByGuest.get(assignment.guest_id)?.plus_one_attending ? 1 : 0), 0);
                    return (
                      <span
                        className="seating-print-map-table"
                        key={table.id}
                        style={{ left: table.position_x + "%", top: table.position_y + "%" }}
                      >
                        <strong>{table.name}</strong><small>{reserved}/{table.capacity} seats</small>
                      </span>
                    );
                  })}
                </div>

                {roomTables.length ? roomTables.map((table) => {
                  const tableAssignments = [...(assignmentsByTable.get(table.id) ?? [])]
                    .sort((a, b) => (a.seat_number ?? 99999) - (b.seat_number ?? 99999));
                  return (
                    <section className="seating-print-section" key={table.id}>
                      <h3>{table.name} · {table.shape.replaceAll("_", " ")} · {table.capacity} seats</h3>
                      {tableAssignments.length ? (
                        <table className="seating-print-table">
                          <thead><tr><th>Guest</th><th>Type</th><th>RSVP</th><th>Seat</th><th>Plus-one</th></tr></thead>
                          <tbody>
                            {tableAssignments.map((assignment) => {
                              const guest = guestById.get(assignment.guest_id);
                              if (!guest) return null;
                              const rsvp = rsvpByGuest.get(guest.id);
                              return (
                                <tr key={assignment.id}>
                                  <td>{guestName(guest)}</td>
                                  <td>{guest.guest_type}</td>
                                  <td>{rsvp?.response ?? "awaiting"}</td>
                                  <td>{assignment.seat_number ?? "Auto"}</td>
                                  <td>{rsvp?.plus_one_attending ? "Yes · 1 extra cover" : "No"}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      ) : <p className="seating-print-empty">No guests assigned.</p>}
                    </section>
                  );
                }) : <p className="seating-print-empty">No tables have been added to this room.</p>}
              </section>
            );
          }) : <p className="seating-print-empty">No room charts have been created for this event.</p>}

          <section className="seating-print-section">
            <h2>Unassigned guests</h2>
            <p className="seating-print-subtitle">Active guests who have not been placed at a table. Declined guests are omitted.</p>
            {unassignedGuests.length ? (
              <table className="seating-print-table">
                <thead><tr><th>Guest</th><th>Type</th><th>RSVP</th><th>Plus-one</th></tr></thead>
                <tbody>{unassignedGuests.map((guest) => {
                  const rsvp = rsvpByGuest.get(guest.id);
                  return <tr key={guest.id}><td>{guestName(guest)}</td><td>{guest.guest_type}</td><td>{rsvp?.response ?? "awaiting"}</td><td>{rsvp?.plus_one_attending ? "Yes" : "No"}</td></tr>;
                })}</tbody>
              </table>
            ) : <p className="seating-print-empty">All active, non-declined guests are assigned.</p>}
          </section>
        </>
      ) : (
        <>
          <div className="seating-print-summary">
            <div className="seating-print-stat"><span>Confirmed guests</span><strong>{catering.confirmedGuests}</strong></div>
            <div className="seating-print-stat"><span>Plus-one covers</span><strong>{catering.plusOneCovers}</strong></div>
            <div className="seating-print-stat"><span>Total confirmed covers</span><strong>{catering.totalConfirmedCovers}</strong></div>
            <div className="seating-print-stat"><span>Not assigned to a table</span><strong>{catering.unassignedCovers}</strong></div>
          </div>
          <p className="seating-print-note">Counts are based on current “attending” RSVPs. Awaiting, undecided, and declined responses are excluded. This sheet provides headcounts only; it is not a menu, dietary requirement, or allergy register.</p>
          {charts.length ? charts.map((chart) => {
            const roomTables = tables.filter((table) => table.chart_id === chart.id);
            const roomCount = cateringByRoom.get(chart.id) ?? { guests: 0, plusOnes: 0, covers: 0 };
            return (
              <section className="seating-print-room" key={chart.id}>
                <h2>{chart.name}</h2>
                <p className="seating-print-subtitle">{roomTables.length} tables · {roomCount.covers} confirmed covers</p>
                {roomTables.length ? (
                  <table className="seating-print-table">
                    <thead><tr><th>Table</th><th>Capacity</th><th>Confirmed guests</th><th>Plus-one covers</th><th>Total covers</th></tr></thead>
                    <tbody>{roomTables.map((table) => {
                      const count = cateringByTable.get(table.id);
                      return <tr key={table.id}><td>{table.name}</td><td>{table.capacity}</td><td>{count?.confirmedGuests ?? 0}</td><td>{count?.plusOneCovers ?? 0}</td><td>{count?.confirmedCovers ?? 0}</td></tr>;
                    })}</tbody>
                    <tfoot><tr><td colSpan={2}>Room total</td><td>{roomCount.guests}</td><td>{roomCount.plusOnes}</td><td>{roomCount.covers}</td></tr></tfoot>
                  </table>
                ) : <p className="seating-print-empty">No tables have been added to this room.</p>}
              </section>
            );
          }) : <p className="seating-print-empty">No room charts have been created for this event.</p>}
          <section className="seating-print-section">
            <h2>Event-wide reconciliation</h2>
            <table className="seating-print-table">
              <tbody>
                <tr><td>Confirmed covers assigned to a table</td><td>{catering.assignedCovers}</td></tr>
                <tr><td>Confirmed covers not yet assigned to a table</td><td>{catering.unassignedCovers}</td></tr>
                <tr><th>Total confirmed event covers</th><th>{catering.totalConfirmedCovers}</th></tr>
              </tbody>
            </table>
          </section>
        </>
      )}

      <footer className="seating-print-footer">Generated from the current Evendia event seating records · Keep this private report with authorized event staff.</footer>
    </main>
  );
}
