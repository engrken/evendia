import type { DemoGuestCategory } from "@/lib/seating-demo";

export type DemoGuestRsvp = "awaiting" | "accepted" | "declined";
export type EventDemoGuest = {
  id: string;
  eventId: string;
  name: string;
  group: string;
  category: DemoGuestCategory;
  rsvp: DemoGuestRsvp;
  invitationToken: string;
  createdAt: string;
  respondedAt: string | null;
};

const STORAGE_PREFIX = "evendia:event-demo-guests:v1:";
const categories: DemoGuestCategory[] = ["Family", "Friends", "Wedding party", "Colleagues"];
const statuses: DemoGuestRsvp[] = ["awaiting", "accepted", "declined"];

const initialRoster: Array<Pick<EventDemoGuest, "name" | "group" | "category" | "rsvp">> = [
  { name: "Emma Bennett", group: "Bennett family", category: "Family", rsvp: "accepted" },
  { name: "Liam Bennett", group: "Bennett family", category: "Family", rsvp: "accepted" },
  { name: "Ava Morgan", group: "Wedding party", category: "Wedding party", rsvp: "accepted" },
  { name: "Ethan Brooks", group: "College friends", category: "Friends", rsvp: "awaiting" },
  { name: "Sofia Reyes", group: "Reyes family", category: "Family", rsvp: "awaiting" },
  { name: "Noah Carter", group: "College friends", category: "Friends", rsvp: "declined" },
];

const extraSampleNames = [
  "Olivia Parker", "Lucas Bennett", "Amelia Foster", "Mason Rivera",
  "Isabella Hayes", "James Cooper", "Mia Thompson", "Benjamin Lee",
  "Charlotte Reed", "Elijah Brooks", "Harper Collins", "Henry Walker",
];

function storageKey(eventId: string): string {
  return STORAGE_PREFIX + encodeURIComponent(eventId);
}

function createId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "guest-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function createPreviewToken(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  }
  return createId().replaceAll("-", "") + createId().replaceAll("-", "");
}

function isEventDemoGuest(value: unknown, eventId: string): value is EventDemoGuest {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return item.eventId === eventId &&
    typeof item.id === "string" && item.id.length > 0 &&
    typeof item.name === "string" && item.name.trim().length > 1 &&
    typeof item.group === "string" &&
    typeof item.category === "string" && categories.includes(item.category as DemoGuestCategory) &&
    typeof item.rsvp === "string" && statuses.includes(item.rsvp as DemoGuestRsvp) &&
    typeof item.invitationToken === "string" && item.invitationToken.length >= 24 &&
    typeof item.createdAt === "string" &&
    (item.respondedAt === null || typeof item.respondedAt === "string");
}

function saveEventGuests(eventId: string, guests: EventDemoGuest[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(storageKey(eventId), JSON.stringify(guests));
    return true;
  } catch {
    return false;
  }
}

export function readEventDemoGuests(eventId: string): EventDemoGuest[] {
  if (typeof window === "undefined" || !eventId) return [];
  try {
    const stored = window.localStorage.getItem(storageKey(eventId));
    if (stored === null) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    const guests = parsed.filter((item) => isEventDemoGuest(item, eventId));
    const ids = new Set<string>();
    const tokens = new Set<string>();
    for (const guest of guests) {
      if (ids.has(guest.id) || tokens.has(guest.invitationToken)) return [];
      ids.add(guest.id);
      tokens.add(guest.invitationToken);
    }
    return guests;
  } catch {
    return [];
  }
}

/** Initialize an independent fictional roster for this event in this browser only. */
export function ensureEventDemoGuests(eventId: string): EventDemoGuest[] {
  if (typeof window === "undefined" || !eventId) return [];
  try {
    const existing = window.localStorage.getItem(storageKey(eventId));
    if (existing !== null) return readEventDemoGuests(eventId);
    const now = new Date().toISOString();
    const seeded = initialRoster.map((guest) => ({
      ...guest,
      id: createId(),
      eventId,
      invitationToken: createPreviewToken(),
      createdAt: now,
      respondedAt: guest.rsvp === "awaiting" ? null : now,
    }));
    return saveEventGuests(eventId, seeded) ? seeded : [];
  } catch {
    return [];
  }
}

/** Add only a pre-defined fictional sample guest; this preview does not collect real contact data. */
export function addEventDemoGuest(eventId: string): EventDemoGuest | null {
  const guests = readEventDemoGuests(eventId);
  const usedNames = new Set(guests.map((guest) => guest.name));
  const baseName = extraSampleNames.find((name) => !usedNames.has(name));
  if (!baseName) return null;
  const guest: EventDemoGuest = {
    id: createId(),
    eventId,
    name: baseName,
    group: "Additional sample guests",
    category: "Friends",
    rsvp: "awaiting",
    invitationToken: createPreviewToken(),
    createdAt: new Date().toISOString(),
    respondedAt: null,
  };
  return saveEventGuests(eventId, [...guests, guest]) ? guest : null;
}

export function removeEventDemoGuest(eventId: string, guestId: string): boolean {
  const guests = readEventDemoGuests(eventId);
  if (!guests.some((guest) => guest.id === guestId)) return false;
  return saveEventGuests(eventId, guests.filter((guest) => guest.id !== guestId));
}

export function findEventDemoInvitation(eventId: string, token: string): EventDemoGuest | null {
  if (!eventId || !token) return null;
  return readEventDemoGuests(eventId).find((guest) => guest.invitationToken === token) ?? null;
}

export function updateEventDemoRsvp(
  eventId: string,
  token: string,
  rsvp: Exclude<DemoGuestRsvp, "awaiting">,
): EventDemoGuest | null {
  const guests = readEventDemoGuests(eventId);
  const current = guests.find((guest) => guest.invitationToken === token);
  if (!current) return null;
  const updated = { ...current, rsvp, respondedAt: new Date().toISOString() };
  return saveEventGuests(eventId, guests.map((guest) => guest.id === current.id ? updated : guest)) ? updated : null;
}

export function demoRsvpLabel(rsvp: DemoGuestRsvp): string {
  if (rsvp === "accepted") return "Attending";
  if (rsvp === "declined") return "Unable to attend";
  return "Awaiting response";
}
