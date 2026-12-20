export type SeatingHistoryBatchRecord = {
  id: string; summary: string; change_count: number; created_at: string; applied_at: string;
  undone_at: string | null; discarded_at: string | null;
};
export type SeatingHistoryChangeRecord = {
  id: number; batch_id: string;
  table_name: "event_seating_charts" | "event_seating_tables" | "event_seating_assignments";
  operation: "INSERT" | "UPDATE" | "DELETE";
  old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null;
};
export type SeatingHistoryEntry = {
  id: string; summary: string; createdAt: string; changeCount: number;
  status: "applied" | "undone" | "discarded"; details: string[];
};
type HistoryGuest = { id: string; first_name: string; last_name: string };
type HistoryChart = { id: string; name: string };
type HistoryTable = { id: string; chart_id: string; name: string };

function value(row: Record<string, unknown> | null, key: string): string {
  const item = row?.[key];
  return item === null || item === undefined ? "" : String(item);
}
function personName(id: string, guests: Map<string, HistoryGuest>): string {
  const guest = guests.get(id);
  return guest ? (guest.first_name + " " + guest.last_name).trim() : "Guest";
}
function position(row: Record<string, unknown>): string {
  return String(row.position_x ?? "?") + "%, " + String(row.position_y ?? "?") + "%";
}
function describe(
  change: SeatingHistoryChangeRecord,
  guests: Map<string, HistoryGuest>,
  tables: Map<string, HistoryTable>,
  rooms: Map<string, HistoryChart>,
): string {
  const before = change.old_data;
  const after = change.new_data;
  const row = after ?? before ?? {};
  if (change.table_name === "event_seating_charts") {
    const name = value(row, "name") || "Room";
    if (change.operation === "INSERT") return "Added room " + name + ".";
    if (change.operation === "DELETE") return "Removed room " + name + ".";
    if (value(before, "name") !== value(after, "name")) return "Renamed room " + value(before, "name") + " to " + value(after, "name") + ".";
    if (value(before, "width_m") !== value(after, "width_m") || value(before, "height_m") !== value(after, "height_m")) return "Changed the dimensions of " + name + ".";
    return "Updated room " + name + ".";
  }
  if (change.table_name === "event_seating_tables") {
    const name = value(row, "name") || "Table";
    const room = rooms.get(value(row, "chart_id"))?.name;
    const label = room ? room + " · " + name : name;
    if (change.operation === "INSERT") return "Added " + label + ".";
    if (change.operation === "DELETE") return "Removed " + label + ".";
    if (value(before, "position_x") !== value(after, "position_x") || value(before, "position_y") !== value(after, "position_y")) {
      return "Moved " + name + " from " + position(before ?? {}) + " to " + position(after ?? {}) + ".";
    }
    const fields: string[] = [];
    if (value(before, "name") !== value(after, "name")) fields.push("name");
    if (value(before, "shape") !== value(after, "shape")) fields.push("shape");
    if (value(before, "capacity") !== value(after, "capacity")) fields.push("capacity " + value(before, "capacity") + " → " + value(after, "capacity"));
    return fields.length ? "Updated " + name + ": " + fields.join(", ") + "." : "Updated " + label + ".";
  }
  const guest = personName(value(row, "guest_id"), guests);
  const tableFor = (record: Record<string, unknown> | null) => {
    const table = tables.get(value(record, "table_id"));
    const room = table ? rooms.get(table.chart_id) : undefined;
    return table ? (room ? room.name + " · " : "") + table.name : "a table";
  };
  if (change.operation === "INSERT") return "Seated " + guest + " at " + tableFor(after) + (value(after, "seat_number") ? " · seat " + value(after, "seat_number") : "") + ".";
  if (change.operation === "DELETE") return "Removed " + guest + " from " + tableFor(before) + ".";
  if (value(before, "table_id") !== value(after, "table_id")) return "Moved " + guest + " from " + tableFor(before) + " to " + tableFor(after) + ".";
  if (value(before, "seat_number") !== value(after, "seat_number")) return "Changed " + guest + "'s seat from " + (value(before, "seat_number") || "auto") + " to " + (value(after, "seat_number") || "auto") + ".";
  return "Updated the seating assignment for " + guest + ".";
}

export function buildSeatingHistoryEntries(
  batches: SeatingHistoryBatchRecord[], changes: SeatingHistoryChangeRecord[],
  guests: HistoryGuest[], charts: HistoryChart[], tables: HistoryTable[],
): SeatingHistoryEntry[] {
  const guestMap = new Map(guests.map((guest) => [guest.id, guest]));
  const roomMap = new Map(charts.map((chart) => [chart.id, chart]));
  const tableMap = new Map(tables.map((table) => [table.id, table]));
  for (const change of changes) {
    for (const row of [change.old_data, change.new_data]) {
      if (!row) continue;
      if (change.table_name === "event_seating_charts") {
        const id = value(row, "id");
        if (id && !roomMap.has(id)) roomMap.set(id, { id, name: value(row, "name") || "Room" });
      } else if (change.table_name === "event_seating_tables") {
        const id = value(row, "id");
        if (id && !tableMap.has(id)) tableMap.set(id, { id, chart_id: value(row, "chart_id"), name: value(row, "name") || "Table" });
      }
    }
  }
  const grouped = new Map<string, SeatingHistoryChangeRecord[]>();
  for (const change of changes) grouped.set(change.batch_id, [...(grouped.get(change.batch_id) ?? []), change]);
  return batches.map((batch) => ({
    id: batch.id, summary: batch.summary, createdAt: batch.created_at, changeCount: batch.change_count,
    status: batch.discarded_at ? "discarded" : batch.undone_at ? "undone" : "applied",
    details: (grouped.get(batch.id) ?? []).sort((a, b) => a.id - b.id).map((change) => describe(change, guestMap, tableMap, roomMap)),
  }));
}
