export type EventKind = "wedding" | "birthday" | "graduation" | "corporate" | "other";
export type DemoEvent = { id: string; name: string; kind: EventKind; date: string; venue: string; createdAt: string };
const STORAGE_KEY = "evendia:organizer-demo-events:v1";
const EVENT_KINDS: EventKind[] = ["wedding", "birthday", "graduation", "corporate", "other"];

function isDemoEvent(value: unknown): value is DemoEvent {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.name === "string" && item.name.trim().length >= 2 &&
    EVENT_KINDS.includes(item.kind as EventKind) && typeof item.date === "string" &&
    typeof item.venue === "string" && typeof item.createdAt === "string";
}

export function readDemoEvents(): DemoEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter(isDemoEvent) : [];
  } catch { return []; }
}

export function addDemoEvent(input: Omit<DemoEvent, "id" | "createdAt">): DemoEvent {
  const event: DemoEvent = {
    ...input,
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "demo-" + Date.now(),
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([event, ...readDemoEvents()]));
  return event;
}

export function updateDemoEvent(
  id: string,
  patch: Partial<Pick<DemoEvent, "name" | "kind" | "date" | "venue">>,
): DemoEvent | null {
  if (typeof window === "undefined") return null;
  const events = readDemoEvents();
  const current = events.find((event) => event.id === id);
  if (!current) return null;

  const name = (patch.name ?? current.name).trim();
  if (name.length < 2) return null;
  const kind = patch.kind ?? current.kind;
  if (!EVENT_KINDS.includes(kind)) return null;

  const updated: DemoEvent = {
    ...current,
    ...patch,
    name,
    kind,
    date: patch.date ?? current.date,
    venue: (patch.venue ?? current.venue).trim(),
  };
  const next = events.map((event) => event.id === id ? updated : event);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return updated;
  } catch {
    return null;
  }
}

export function eventKindLabel(kind: EventKind): string {
  const labels: Record<EventKind, string> = {
    wedding: "Wedding", birthday: "Birthday", graduation: "Graduation",
    corporate: "Corporate event", other: "Other celebration",
  };
  return labels[kind] ?? "Event";
}

export function formatEventDate(date: string): string {
  if (!date) return "Date to be confirmed";
  const parsed = new Date(date + "T12:00:00");
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(parsed);
}
