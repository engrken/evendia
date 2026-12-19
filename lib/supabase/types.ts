export type EventKind = "wedding" | "birthday" | "corporate" | "social" | "conference" | "other";
export type EventStatus = "draft" | "published" | "completed" | "cancelled";

export type EventRecord = {
  id: string;
  workspace_id: string;
  title: string;
  kind: EventKind;
  event_date: string | null;
  venue: string | null;
  timezone: string;
  status: EventStatus;
  description: string | null;
  created_at: string;
  archived_at: string | null;
  archived_by: string | null;
};

export function eventKindLabel(kind: EventKind) {
  const labels: Record<EventKind, string> = {
    wedding: "Wedding", birthday: "Birthday", corporate: "Corporate event",
    social: "Social gathering", conference: "Conference", other: "Other celebration",
  };
  return labels[kind];
}

export function formatEventDate(value: string | null) {
  if (!value) return "Date to be decided";
  const date = new Date(value + "T12:00:00");
  if (Number.isNaN(date.getTime())) return "Date to be decided";
  return new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(date);
}
