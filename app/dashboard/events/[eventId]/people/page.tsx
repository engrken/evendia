import { notFound, redirect } from "next/navigation";
import { getCurrentEvent } from "@/lib/supabase/data";
import { EventPeoplePreview } from "./people-preview";

export default async function EventPeoplePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const event = await getCurrentEvent(eventId);
  if (!event) notFound();
  if (event.archived_at) redirect("/dashboard/events/" + encodeURIComponent(event.id));

  return <EventPeoplePreview event={{
    id: event.id,
    name: event.title,
    kind: event.kind,
    date: event.event_date ?? "",
    venue: event.venue ?? "",
  }} />;
}
