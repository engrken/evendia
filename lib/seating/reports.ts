export type SeatingReportGuest = {
  id: string;
  first_name: string;
  last_name: string;
  guest_type: string;
};

export type SeatingReportRsvp = {
  guest_id: string;
  response: "attending" | "declined" | "undecided";
  plus_one_attending: boolean;
};

export type SeatingReportTable = {
  id: string;
  chart_id: string;
  name: string;
  capacity: number;
};

export type SeatingReportAssignment = {
  guest_id: string;
  table_id: string;
  seat_number: number | null;
};

export type CateringTableSummary = {
  tableId: string;
  tableName: string;
  capacity: number;
  confirmedGuests: number;
  plusOneCovers: number;
  confirmedCovers: number;
};

export type CateringSummary = {
  confirmedGuests: number;
  plusOneCovers: number;
  totalConfirmedCovers: number;
  assignedCovers: number;
  unassignedCovers: number;
  tables: CateringTableSummary[];
};

export function getSeatingRsvpStatus(
  guestId: string,
  rsvpsByGuest: ReadonlyMap<string, SeatingReportRsvp>,
): "attending" | "declined" | "undecided" | "awaiting" {
  return rsvpsByGuest.get(guestId)?.response ?? "awaiting";
}

/**
 * Confirmed catering covers are based only on an attending RSVP and its
 * attending plus-one. Guests without a valid table assignment are counted
 * separately so the event total is never understated by incomplete seating.
 */
export function buildCateringSummary(
  guests: SeatingReportGuest[],
  rsvps: SeatingReportRsvp[],
  assignments: SeatingReportAssignment[],
  tables: SeatingReportTable[],
): CateringSummary {
  const guestById = new Map(guests.map((guest) => [guest.id, guest]));
  const rsvpByGuest = new Map(rsvps.map((rsvp) => [rsvp.guest_id, rsvp]));
  const tableById = new Map(tables.map((table) => [table.id, table]));
  const assignmentsByTable = new Map<string, SeatingReportAssignment[]>();

  for (const assignment of assignments) {
    if (!guestById.has(assignment.guest_id) || !tableById.has(assignment.table_id)) continue;
    const current = assignmentsByTable.get(assignment.table_id) ?? [];
    current.push(assignment);
    assignmentsByTable.set(assignment.table_id, current);
  }

  const tableSummaries = tables.map((table) => {
    let confirmedGuests = 0;
    let plusOneCovers = 0;
    for (const assignment of assignmentsByTable.get(table.id) ?? []) {
      const rsvp = rsvpByGuest.get(assignment.guest_id);
      if (rsvp?.response !== "attending") continue;
      confirmedGuests += 1;
      if (rsvp.plus_one_attending) plusOneCovers += 1;
    }
    return {
      tableId: table.id,
      tableName: table.name,
      capacity: table.capacity,
      confirmedGuests,
      plusOneCovers,
      confirmedCovers: confirmedGuests + plusOneCovers,
    };
  });

  let confirmedGuests = 0;
  let plusOneCovers = 0;
  let assignedCovers = 0;
  let unassignedCovers = 0;
  const assignedGuestIds = new Set(
    assignments
      .filter((assignment) => tableById.has(assignment.table_id) && guestById.has(assignment.guest_id))
      .map((assignment) => assignment.guest_id),
  );

  for (const guest of guests) {
    const rsvp = rsvpByGuest.get(guest.id);
    if (rsvp?.response !== "attending") continue;
    const covers = 1 + (rsvp.plus_one_attending ? 1 : 0);
    confirmedGuests += 1;
    if (rsvp.plus_one_attending) plusOneCovers += 1;
    if (assignedGuestIds.has(guest.id)) assignedCovers += covers;
    else unassignedCovers += covers;
  }

  const totalConfirmedCovers = confirmedGuests + plusOneCovers;
  // Keep the count sheet internally consistent even if a corrupt duplicate
  // assignment is ever returned; normal database constraints prevent this.
  assignedCovers = Math.min(assignedCovers, totalConfirmedCovers);
  unassignedCovers = totalConfirmedCovers - assignedCovers;

  return {
    confirmedGuests,
    plusOneCovers,
    totalConfirmedCovers,
    assignedCovers,
    unassignedCovers,
    tables: tableSummaries,
  };
}
