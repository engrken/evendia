"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/lib/supabase/data";
import type { EventKind } from "@/lib/supabase/types";

export type EventActionState = { error?: string; message?: string; eventId?: string };
const allowedKinds: EventKind[] = ["wedding", "birthday", "corporate", "social", "conference", "other"];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getOrCreateWorkspaceId(supabase: NonNullable<Awaited<ReturnType<typeof getCurrentUserId>>>["supabase"], userId: string) {
  const { data: membership, error: membershipError } = await supabase
    .from("workspace_members").select("workspace_id").eq("user_id", userId).limit(1).maybeSingle();
  if (membershipError) throw new Error("We couldn't load your workspace. Please refresh and try again.");
  if (membership?.workspace_id) return membership.workspace_id as string;

  const slug = "evendia-" + randomUUID().slice(0, 8);
  const { data: workspaceId, error } = await supabase.rpc("create_workspace", {
    p_name: "My Evendia Workspace", p_slug: slug,
  });
  if (error || !workspaceId) throw new Error("We couldn't prepare your workspace. Please try again.");
  return workspaceId as string;
}

export async function createEventAction(_previous: EventActionState, formData: FormData): Promise<EventActionState> {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again to continue." };

  const title = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "wedding") as EventKind;
  const eventDate = String(formData.get("date") ?? "").trim();
  const venue = String(formData.get("venue") ?? "").trim();
  if (title.length < 2 || title.length > 160) return { error: "Event name must be between 2 and 160 characters." };
  if (!allowedKinds.includes(kind)) return { error: "Choose a valid event type." };
  if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return { error: "Choose a valid event date." };
  if (venue.length > 120) return { error: "Venue must be 120 characters or fewer." };

  try {
    const workspaceId = await getOrCreateWorkspaceId(context.supabase, context.userId);
    const { data, error } = await context.supabase.from("events").insert({
      workspace_id: workspaceId, title, kind, event_date: eventDate || null,
      venue: venue || null, timezone: "Asia/Manila", status: "draft", created_by: context.userId,
    }).select("id").single();
    if (error || !data) return { error: "We couldn't save this event. Please try again." };
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/events");
    return { eventId: data.id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "We couldn't prepare your workspace." };
  }
}

export async function updateEventAction(_previous: EventActionState, formData: FormData): Promise<EventActionState> {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again to continue." };
  const eventId = String(formData.get("eventId") ?? "");
  const title = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "") as EventKind;
  const eventDate = String(formData.get("date") ?? "").trim();
  const venue = String(formData.get("venue") ?? "").trim();
  if (!uuidPattern.test(eventId)) return { error: "This event could not be found." };
  if (title.length < 2 || title.length > 160) return { error: "Event name must be between 2 and 160 characters." };
  if (!allowedKinds.includes(kind)) return { error: "Choose a valid event type." };
  if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return { error: "Choose a valid event date." };
  if (venue.length > 120) return { error: "Venue must be 120 characters or fewer." };
  const { data, error } = await context.supabase.from("events")
    .update({ title, kind, event_date: eventDate || null, venue: venue || null })
    .eq("id", eventId).select("id").maybeSingle();
  if (error || !data) return { error: "We couldn't update this event. Check your access and try again." };
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/events/" + eventId);
  return { message: "Event details saved." };
}
