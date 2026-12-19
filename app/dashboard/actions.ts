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


export type EventLifecycleState = { error?: string; message?: string };

async function setEventArchivedState(eventId: string, archived: boolean): Promise<EventLifecycleState> {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again to continue." };
  if (!uuidPattern.test(eventId)) return { error: "This event could not be found." };

  const { data: event, error: eventError } = await context.supabase
    .from("events").select("workspace_id,archived_at").eq("id", eventId).maybeSingle();
  if (eventError || !event) return { error: "This event could not be found in your workspace." };

  const { data: membership, error: membershipError } = await context.supabase
    .from("workspace_members").select("role")
    .eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (membershipError || !membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) {
    return { error: "You don't have permission to change this event's archive status." };
  }

  if (archived && event.archived_at) return { message: "This event is already archived." };
  if (!archived && !event.archived_at) return { message: "This event is already active." };

  const changes = archived
    ? { archived_at: new Date().toISOString(), archived_by: context.userId }
    : { archived_at: null, archived_by: null };
  const { data, error } = await context.supabase.from("events")
    .update(changes).eq("id", eventId).select("id").maybeSingle();
  if (error || !data) return { error: "We couldn't update this event. Check your access and try again." };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/events/" + eventId);
  revalidatePath("/dashboard/events/" + eventId + "/people");
  return { message: archived ? "Event archived. You can restore it at any time." : "Event restored to your active events." };
}

export async function archiveEventAction(_previous: EventLifecycleState, formData: FormData): Promise<EventLifecycleState> {
  return setEventArchivedState(String(formData.get("eventId") ?? ""), true);
}

export async function restoreEventAction(_previous: EventLifecycleState, formData: FormData): Promise<EventLifecycleState> {
  return setEventArchivedState(String(formData.get("eventId") ?? ""), false);
}
