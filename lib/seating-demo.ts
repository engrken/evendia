
export type DemoGuestStatus = "confirmed" | "pending" | "declined";
export type DemoGuestCategory = "Family" | "Friends" | "Wedding party" | "Colleagues";
export type DemoGuest = { id: string; name: string; group: string; category: DemoGuestCategory; status: DemoGuestStatus };

export const sampleGuests: DemoGuest[] = [
  { id: "g-01", name: "Maya Bennett", group: "Bennett family", category: "Family", status: "confirmed" },
  { id: "g-02", name: "Daniel Bennett", group: "Bennett family", category: "Family", status: "confirmed" },
  { id: "g-03", name: "Olivia Bennett", group: "Bennett family", category: "Family", status: "confirmed" },
  { id: "g-04", name: "Noah Bennett", group: "Bennett family", category: "Family", status: "confirmed" },
  { id: "g-05", name: "Sofia Reyes", group: "Reyes family", category: "Family", status: "confirmed" },
  { id: "g-06", name: "Lucas Reyes", group: "Reyes family", category: "Family", status: "confirmed" },
  { id: "g-07", name: "Amelia Reyes", group: "Reyes family", category: "Family", status: "pending" },
  { id: "g-08", name: "Ethan Brooks", group: "College friends", category: "Friends", status: "confirmed" },
  { id: "g-09", name: "Chloe Brooks", group: "College friends", category: "Friends", status: "confirmed" },
  { id: "g-10", name: "Liam Carter", group: "College friends", category: "Friends", status: "pending" },
  { id: "g-11", name: "Grace Carter", group: "College friends", category: "Friends", status: "confirmed" },
  { id: "g-12", name: "Ava Morgan", group: "Wedding party", category: "Wedding party", status: "confirmed" },
  { id: "g-13", name: "James Morgan", group: "Wedding party", category: "Wedding party", status: "confirmed" },
  { id: "g-14", name: "Isabella Cole", group: "Wedding party", category: "Wedding party", status: "confirmed" },
  { id: "g-15", name: "Oliver Cole", group: "Wedding party", category: "Wedding party", status: "confirmed" },
  { id: "g-16", name: "Mia Thompson", group: "Work friends", category: "Colleagues", status: "pending" },
  { id: "g-17", name: "Benjamin Lee", group: "Work friends", category: "Colleagues", status: "confirmed" },
  { id: "g-18", name: "Evelyn Lee", group: "Work friends", category: "Colleagues", status: "declined" },
  { id: "g-19", name: "Henry Walker", group: "Family friends", category: "Friends", status: "confirmed" },
  { id: "g-20", name: "Harper Walker", group: "Family friends", category: "Friends", status: "pending" },
];

export type TableShape = "round" | "rectangle" | "banquet" | "sweetheart";
export type DemoTable = { id: string; name: string; shape: TableShape; capacity: number; guestIds: string[] };

export const initialDemoTables: DemoTable[] = [
  { id: "t-01", name: "Table 01", shape: "round", capacity: 8, guestIds: ["g-01", "g-02", "g-03", "g-04"] },
  { id: "t-02", name: "Table 02", shape: "round", capacity: 8, guestIds: ["g-05", "g-06"] },
  { id: "t-03", name: "Table 03", shape: "round", capacity: 8, guestIds: ["g-08", "g-09", "g-11"] },
  { id: "t-04", name: "Table 04", shape: "round", capacity: 8, guestIds: ["g-12", "g-13", "g-14", "g-15"] },
  { id: "t-05", name: "Table 05", shape: "rectangle", capacity: 8, guestIds: ["g-17", "g-19"] },
];

export const statusLabel: Record<DemoGuestStatus, string> = {
  confirmed: "Confirmed", pending: "Awaiting RSVP", declined: "Declined",
};


const SEATING_STORAGE_KEY = "evendia:seating-demo-plan:v1";
const allowedShapes = new Set<TableShape>(["round", "rectangle", "banquet", "sweetheart"]);
const allowedCapacities = new Set([2, 4, 6, 8, 10, 12, 14, 16]);
const eligibleGuestIds = new Set(sampleGuests.filter((guest) => guest.status !== "declined").map((guest) => guest.id));

function cloneInitialTables(): DemoTable[] {
  return initialDemoTables.map((table) => ({ ...table, guestIds: [...table.guestIds] }));
}

function isDemoTableList(value: unknown): value is DemoTable[] {
  if (!Array.isArray(value) || value.length > 20) return false;
  const tableIds = new Set<string>();
  const assignedGuestIds = new Set<string>();

  for (const entry of value) {
    if (!entry || typeof entry !== "object") return false;
    const table = entry as Record<string, unknown>;
    if (typeof table.id !== "string" || !table.id.trim() || tableIds.has(table.id)) return false;
    if (typeof table.name !== "string" || !table.name.trim()) return false;
    if (typeof table.shape !== "string" || !allowedShapes.has(table.shape as TableShape)) return false;
    if (typeof table.capacity !== "number" || !allowedCapacities.has(table.capacity)) return false;
    if (!Array.isArray(table.guestIds) || table.guestIds.length > table.capacity) return false;

    const rowGuestIds = new Set<string>();
    for (const guestId of table.guestIds) {
      if (typeof guestId !== "string" || !eligibleGuestIds.has(guestId)) return false;
      if (rowGuestIds.has(guestId) || assignedGuestIds.has(guestId)) return false;
      rowGuestIds.add(guestId);
      assignedGuestIds.add(guestId);
    }
    tableIds.add(table.id);
  }

  return true;
}

/** Restore a validated, fictional seating plan from this browser only. */
export function readDemoTables(): DemoTable[] {
  if (typeof window === "undefined") return cloneInitialTables();

  try {
    const stored = window.localStorage.getItem(SEATING_STORAGE_KEY);
    if (!stored) return cloneInitialTables();

    const parsed: unknown = JSON.parse(stored);
    if (!isDemoTableList(parsed)) return cloneInitialTables();

    return parsed.map((table) => ({ ...table, guestIds: [...table.guestIds] }));
  } catch {
    return cloneInitialTables();
  }
}

/** Save a valid demo plan locally; never sends data to a server. */
export function writeDemoTables(tables: DemoTable[]): boolean {
  if (typeof window === "undefined" || !isDemoTableList(tables)) return false;

  try {
    window.localStorage.setItem(SEATING_STORAGE_KEY, JSON.stringify(tables));
    return true;
  } catch {
    return false;
  }
}
