"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/lib/supabase/data";
import { createClient } from "@/lib/supabase/server";
import type { EventKind } from "@/lib/supabase/types";
import {getActiveWorkspaceId,setActiveWorkspaceCookie} from "@/lib/supabase/workspace-context";

export type EventActionState = { error?: string; message?: string; eventId?: string };
const allowedKinds: EventKind[] = ["wedding", "birthday", "corporate", "social", "conference", "other"];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getOrCreateWorkspaceId(supabase: NonNullable<Awaited<ReturnType<typeof getCurrentUserId>>>["supabase"], userId: string) {
  const activeWorkspaceId=await getActiveWorkspaceId(supabase,userId);
  if(activeWorkspaceId)return activeWorkspaceId;
  const slug="evendia-"+randomUUID().slice(0,8);
  const {data:workspaceId,error}=await supabase.rpc("create_workspace",{
    p_name:"My Evendia Workspace",p_slug:slug,
  });
  if(error||typeof workspaceId!=="string")throw new Error("We couldn't prepare your workspace. Please try again.");
  await setActiveWorkspaceCookie(workspaceId);
  return workspaceId;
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
  const activeWorkspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!activeWorkspaceId)return {error:"Select a workspace before editing an event."};
  const { data, error } = await context.supabase.from("events")
    .update({ title, kind, event_date: eventDate || null, venue: venue || null })
    .eq("workspace_id",activeWorkspaceId).eq("id", eventId).select("id").maybeSingle();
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

  const activeWorkspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!activeWorkspaceId)return {error:"Select a workspace before changing an event."};
  const { data: event, error: eventError } = await context.supabase
    .from("events").select("workspace_id,archived_at")
    .eq("workspace_id",activeWorkspaceId).eq("id", eventId).maybeSingle();
  if (eventError || !event) return { error: "This event could not be found in your workspace." };

  const { data: membership, error: membershipError } = await context.supabase
    .from("workspace_members").select("role")
    .eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (membershipError || !membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) {
    return { error: "You don't have permission to change this event's archive status." };
  }

  if (archived && event.archived_at) return { message: "This event is already archived." };
  if (!archived && !event.archived_at) return { message: "This event is already active." };

  if (archived) {
    const { data: website, error: websiteReadError } = await context.supabase
      .from("event_websites")
      .select("status,published_slug,published_content,published_at")
      .eq("event_id", eventId).maybeSingle();
    if (websiteReadError) return { error: "We couldn't check the event website before archiving." };

    if (website?.status === "published") {
      const publicCoverPath = getPublishedCoverImagePath(website.published_content, event.workspace_id, eventId);
      const { error: unpublishError } = await context.supabase.from("event_websites").update({
        status: "draft", published_slug: null, published_content: null, published_at: null,
        updated_at: new Date().toISOString(),
      }).eq("event_id", eventId);
      if (unpublishError) return { error: "We couldn't unpublish the event website. The event was not archived." };

      if (publicCoverPath) {
        const { error: cleanupError } = await context.supabase.storage
          .from(publicEventMediaBucket).remove([publicCoverPath]);
        if (cleanupError) {
          await context.supabase.from("event_websites").update({
            status: "published", published_slug: website.published_slug,
            published_content: website.published_content, published_at: website.published_at,
            updated_at: new Date().toISOString(),
          }).eq("event_id", eventId);
          return { error: "The public cover image could not be removed, so the event was not archived. Please retry." };
        }
      }
      if (website.published_slug) revalidatePath("/e/" + website.published_slug);
    }
  }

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


export type WebsiteActionState = { error?: string; message?: string; slug?: string };
const websiteTemplates = ["garden", "editorial", "minimal"] as const;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const publicEventMediaBucket = "evendia-public-event-media";
function isEventMediaPath(path: string, workspaceId: string, eventId: string) {
  const parts = path.split("/");
  return parts.length === 3
    && parts[0] === workspaceId
    && parts[1] === eventId
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(parts[2]);
}
function getPublishedCoverImagePath(content: unknown, workspaceId: string, eventId: string): string | null {
  if (!content || typeof content !== "object" || Array.isArray(content)) return null;
  const path = (content as Record<string, unknown>).coverImagePath;
  return typeof path === "string" && isEventMediaPath(path, workspaceId, eventId) ? path : null;
}

async function saveWebsite(formData: FormData, publish: boolean): Promise<WebsiteActionState> {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again." };
  const eventId = String(formData.get("eventId") ?? "");
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const template = String(formData.get("template") ?? "garden");
  const siteTitle = String(formData.get("siteTitle") ?? "").trim();
  const headline = String(formData.get("headline") ?? "").trim();
  const hostNames = String(formData.get("hostNames") ?? "").trim();
  const welcomeMessage = String(formData.get("welcomeMessage") ?? "").trim();
  const showDate = formData.get("showDate") === "on";
  const showVenue = formData.get("showVenue") === "on";
  if (!uuidPattern.test(eventId)) return { error: "This event could not be found." };
  if (!slugPattern.test(slug) || slug.length < 3 || slug.length > 55) return { error: "Use a public URL slug with 3–55 lowercase letters, numbers, and hyphens." };
  if (!websiteTemplates.includes(template as typeof websiteTemplates[number])) return { error: "Choose one of the available templates." };
  if (siteTitle.length < 2 || siteTitle.length > 120) return { error: "Website title must be 2–120 characters." };
  if (headline.length < 2 || headline.length > 160) return { error: "Headline must be 2–160 characters." };
  if (hostNames.length > 140 || welcomeMessage.length > 1800) return { error: "Please shorten the host names or welcome message." };

  const activeWorkspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!activeWorkspaceId)return {error:"Select a workspace before editing an event website."};
  const { data: event, error: eventError } = await context.supabase.from("events")
    .select("id,workspace_id,title,kind,event_date,venue,timezone,archived_at")
    .eq("workspace_id",activeWorkspaceId).eq("id", eventId).maybeSingle();
  if (eventError || !event || event.archived_at) return { error: "This event is unavailable or archived." };
  const { data: membership } = await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (!membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) {
    return { error: "You don't have permission to manage this event website." };
  }

  const content = {
    template, siteTitle, headline, hostNames: hostNames || null, welcomeMessage,
    eventKind: event.kind, eventDate: showDate ? event.event_date : null,
    venue: showVenue ? event.venue : null, timezone: event.timezone,
  };
  const { data: existingWebsite, error: websiteReadError } = await context.supabase
    .from("event_websites").select("id,cover_image_path,published_content,published_slug").eq("event_id", event.id).maybeSingle();
  if (websiteReadError) return { error: "We couldn't load the current website draft. Please refresh and try again." };

  const previousPublicCoverPath = getPublishedCoverImagePath(
    existingWebsite?.published_content, event.workspace_id, event.id
  );
  let nextPublicCoverPath = previousPublicCoverPath;
  let newlyCopiedPublicPath: string | null = null;

  if (publish) {
    const shareCoverImage = formData.get("publishCoverImage") === "on";
    if (!shareCoverImage) {
      nextPublicCoverPath = null;
    } else if (existingWebsite?.cover_image_path) {
      const privatePath = existingWebsite.cover_image_path;
      if (!isEventMediaPath(privatePath, event.workspace_id, event.id)) {
        return { error: "The private cover image path is invalid. Remove and upload the image again." };
      }
      const extension = privatePath.slice(privatePath.lastIndexOf(".") + 1);
      const destinationPath = event.workspace_id + "/" + event.id + "/" + randomUUID() + "." + extension;
      const { error: copyError } = await context.supabase.storage
        .from("evendia-event-media")
        .copy(privatePath, destinationPath, { destinationBucket: publicEventMediaBucket });
      if (copyError) return { error: "We couldn't publish the selected image. Check the upload and try again." };
      newlyCopiedPublicPath = destinationPath;
      nextPublicCoverPath = destinationPath;
    } else if (!previousPublicCoverPath) {
      return { error: "Upload a cover image before choosing to publish one publicly." };
    }
  }

  const publishedContent = {
    ...content,
    ...(publish && nextPublicCoverPath ? { coverImagePath: nextPublicCoverPath } : {}),
  };
  const values = {
    workspace_id: event.workspace_id, event_id: event.id, slug, template_key: template,
    site_title: siteTitle, headline, host_names: hostNames || null,
    welcome_message: welcomeMessage, show_event_date: showDate, show_venue: showVenue,
    cover_image_path: existingWebsite?.cover_image_path ?? null,
    ...(publish ? {
      status: "published",
      published_slug: slug,
      published_content: publishedContent,
      published_at: new Date().toISOString(),
    } : {}),
    updated_at: new Date().toISOString(),
  };
  const write = existingWebsite
    ? await context.supabase.from("event_websites").update(values).eq("event_id", event.id).select("id").maybeSingle()
    : await context.supabase.from("event_websites").insert({
        ...values,
        status: publish ? "published" : "draft",
        ...(publish ? {} : { published_slug: null, published_content: null, published_at: null }),
      }).select("id").single();
  if (write.error || !write.data) {
    if (newlyCopiedPublicPath) {
      await context.supabase.storage.from(publicEventMediaBucket).remove([newlyCopiedPublicPath]);
    }
    if (write.error?.code === "23505") return { error: "That public URL is already in use. Choose another slug." };
    return { error: "We couldn't save the event website. Please try again." };
  }

  let cleanupWarning = "";
  if (publish && previousPublicCoverPath && previousPublicCoverPath !== nextPublicCoverPath) {
    const { error: cleanupError } = await context.supabase.storage
      .from(publicEventMediaBucket).remove([previousPublicCoverPath]);
    if (cleanupError) cleanupWarning = " The previous public cover image could not be cleaned up automatically.";
  }

  revalidatePath("/dashboard/events/" + eventId);
  revalidatePath("/dashboard/events/" + eventId + "/website");
  if (existingWebsite?.published_slug && existingWebsite.published_slug !== slug) {
    revalidatePath("/e/" + existingWebsite.published_slug);
  }
  revalidatePath("/e/" + slug);
  return {
    message: (publish ? "Your event website is published." : "Your website draft is saved.") + cleanupWarning,
    slug,
  };
}

export async function saveEventWebsiteAction(_previous: WebsiteActionState, formData: FormData): Promise<WebsiteActionState> {
  return saveWebsite(formData, false);
}
export async function publishEventWebsiteAction(_previous: WebsiteActionState, formData: FormData): Promise<WebsiteActionState> {
  return saveWebsite(formData, true);
}
export async function unpublishEventWebsiteAction(_previous: WebsiteActionState, formData: FormData): Promise<WebsiteActionState> {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again." };
  const eventId = String(formData.get("eventId") ?? "");
  if (!uuidPattern.test(eventId)) return { error: "This event could not be found." };
  const activeWorkspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!activeWorkspaceId)return {error:"Select a workspace before changing an event website."};
  const { data: event } = await context.supabase.from("events")
    .select("workspace_id").eq("workspace_id",activeWorkspaceId).eq("id", eventId).maybeSingle();
  if (!event) return { error: "This event could not be found in the active workspace." };
  const { data: membership } = await context.supabase.from("workspace_members").select("role")
    .eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (!membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) return { error: "You don't have permission to unpublish this website." };
  const { data: website, error: websiteReadError } = await context.supabase.from("event_websites")
    .select("status,published_slug,published_content,published_at").eq("event_id", eventId).maybeSingle();
  if (websiteReadError) return { error: "We couldn't load the published website. Please refresh and try again." };
  if (!website || website.status !== "published") return { message: "The public website is already unpublished." };

  const publicCoverPath = getPublishedCoverImagePath(website.published_content, event.workspace_id, eventId);
  const { error } = await context.supabase.from("event_websites").update({
    status: "draft", published_slug: null, published_content: null, published_at: null, updated_at: new Date().toISOString(),
  }).eq("event_id", eventId);
  if (error) return { error: "We couldn't unpublish this website. Please try again." };

  if (publicCoverPath) {
    const { error: cleanupError } = await context.supabase.storage.from(publicEventMediaBucket).remove([publicCoverPath]);
    if (cleanupError) {
      await context.supabase.from("event_websites").update({
        status: "published", published_slug: website.published_slug,
        published_content: website.published_content, published_at: website.published_at,
        updated_at: new Date().toISOString(),
      }).eq("event_id", eventId);
      return { error: "The public cover image could not be removed, so the website remains published. Please retry." };
    }
  }

  revalidatePath("/e/" + (website.published_slug ?? String(formData.get("slug") ?? "")));
  revalidatePath("/dashboard/events/" + eventId + "/website");
  return { message: "The public website is unpublished and its public cover image has been removed." };
}


export async function setEventWebsiteCoverImageAction(
  _previous: WebsiteActionState,
  formData: FormData
): Promise<WebsiteActionState> {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again." };

  const eventId = String(formData.get("eventId") ?? "");
  const path = String(formData.get("path") ?? "");
  if (!uuidPattern.test(eventId)) return { error: "This event could not be found." };

  const activeWorkspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!activeWorkspaceId)return {error:"Select a workspace before changing an event cover image."};
  const { data: event, error: eventError } = await context.supabase.from("events")
    .select("id,workspace_id,title,archived_at")
    .eq("workspace_id",activeWorkspaceId).eq("id", eventId).maybeSingle();
  if (eventError || !event || event.archived_at) return { error: "This event is unavailable or archived." };

  const { data: membership } = await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (!membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) {
    return { error: "You don't have permission to change this event website." };
  }

  if (!isEventMediaPath(path, event.workspace_id, event.id)) {
    return { error: "The uploaded image path is invalid for this event." };
  }

  const { data: website, error: readError } = await context.supabase.from("event_websites")
    .select("id,cover_image_path").eq("event_id", event.id).maybeSingle();
  if (readError) return { error: "We couldn't load the website draft." };

  if (website) {
    const { error } = await context.supabase.from("event_websites")
      .update({ cover_image_path: path, updated_at: new Date().toISOString() }).eq("event_id", event.id);
    if (error) return { error: "The image uploaded, but we couldn't attach it to the website. Please retry." };
  } else {
    const baseSlug = event.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "event";
    const { error } = await context.supabase.from("event_websites").insert({
      workspace_id: event.workspace_id,
      event_id: event.id,
      slug: baseSlug + "-" + event.id.slice(0, 8),
      template_key: "garden",
      site_title: event.title,
      headline: "A day to remember",
      host_names: null,
      welcome_message: "We are so happy to celebrate this special day with you.",
      show_event_date: true,
      show_venue: false,
      cover_image_path: path,
      status: "draft",
      updated_at: new Date().toISOString(),
    });
    if (error) return { error: "The image uploaded, but we couldn't create the website draft. Please retry." };
  }

  if (website?.cover_image_path && website.cover_image_path !== path) {
    await context.supabase.storage.from("evendia-event-media").remove([website.cover_image_path]);
  }
  revalidatePath("/dashboard/events/" + event.id + "/website");
  return { message: "Private cover image saved to your event website draft." };
}

export async function removeEventWebsiteCoverImageAction(
  _previous: WebsiteActionState,
  formData: FormData
): Promise<WebsiteActionState> {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again." };
  const eventId = String(formData.get("eventId") ?? "");
  if (!uuidPattern.test(eventId)) return { error: "This event could not be found." };
  const activeWorkspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!activeWorkspaceId)return {error:"Select a workspace before changing an event cover image."};
  const { data: event } = await context.supabase.from("events")
    .select("workspace_id,archived_at")
    .eq("workspace_id",activeWorkspaceId).eq("id", eventId).maybeSingle();
  if (!event || event.archived_at) return { error: "This event is unavailable or archived." };
  const { data: membership } = await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (!membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) {
    return { error: "You don't have permission to change this event website." };
  }
  const { data: website } = await context.supabase.from("event_websites")
    .select("cover_image_path").eq("event_id", eventId).maybeSingle();
  const { error } = await context.supabase.from("event_websites")
    .update({ cover_image_path: null, updated_at: new Date().toISOString() }).eq("event_id", eventId);
  if (error) return { error: "We couldn't remove the cover image from the draft." };
  if (website?.cover_image_path) {
    await context.supabase.storage.from("evendia-event-media").remove([website.cover_image_path]);
  }
  revalidatePath("/dashboard/events/" + eventId + "/website");
  return { message: "Private cover image removed." };
}


export type PeopleActionState = { error?: string; message?: string; inserted?: number; skipped?: number };
const editableWorkspaceRoles = ["owner", "admin", "planner", "editor"];

async function getEditableEvent(eventId: string) {
  const context = await getCurrentUserId();
  if (!context) return { error: "Your session has expired. Sign in again." as const };
  if (!uuidPattern.test(eventId)) return { error: "This event could not be found." as const };
  const activeWorkspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!activeWorkspaceId)return {error:"Select a workspace before managing event records." as const};
  const { data: event, error: eventError } = await context.supabase.from("events")
    .select("id,workspace_id,archived_at")
    .eq("workspace_id",activeWorkspaceId).eq("id", eventId).maybeSingle();
  if (eventError || !event || event.archived_at) return { error: "This event is unavailable or archived." as const };
  const { data: membership, error: membershipError } = await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (membershipError || !membership || !editableWorkspaceRoles.includes(membership.role)) {
    return { error: "You don't have permission to manage this event's guests." as const };
  }
  return { context, event };
}

function readGuestFields(formData: FormData) {
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const emailValue = String(formData.get("email") ?? "").trim().toLowerCase();
  const phoneValue = String(formData.get("phone") ?? "").trim();
  const guestType = String(formData.get("guestType") ?? "adult");
  const notes = String(formData.get("notes") ?? "").trim();
  const householdId = String(formData.get("householdId") ?? "").trim() || null;
  const plusOneAllowed = formData.get("plusOneAllowed") === "on" || formData.get("plusOneAllowed") === "true";
  if (firstName.length < 1 || firstName.length > 100) return { error: "First name is required and must be 100 characters or fewer." as const };
  if (lastName.length > 100) return { error: "Last name must be 100 characters or fewer." as const };
  if (emailValue.length > 254 || (emailValue && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue))) {
    return { error: "Enter a valid email address, or leave it blank." as const };
  }
  if (phoneValue.length > 40) return { error: "Phone number must be 40 characters or fewer." as const };
  if (!["adult", "child", "vendor", "other"].includes(guestType)) return { error: "Choose a valid guest type." as const };
  if (notes.length > 500) return { error: "Notes must be 500 characters or fewer." as const };
  return {
    value: {
      first_name: firstName,
      last_name: lastName,
      email: emailValue || null,
      phone: phoneValue || null,
      guest_type: guestType,
      plus_one_allowed: plusOneAllowed,
      notes,
      household_id: householdId,
    },
  };
}

async function validateHousehold(context: NonNullable<Awaited<ReturnType<typeof getCurrentUserId>>>, eventId: string, workspaceId: string, householdId: string | null) {
  if (!householdId) return true;
  if (!uuidPattern.test(householdId)) return false;
  const { data, error } = await context.supabase.from("event_households")
    .select("id").eq("id", householdId).eq("event_id", eventId)
    .eq("workspace_id", workspaceId).is("archived_at", null).maybeSingle();
  return !error && Boolean(data);
}

export async function createEventHouseholdAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  const name = String(formData.get("name") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  if (name.length < 1 || name.length > 120) return { error: "Household name is required and must be 120 characters or fewer." };
  if (notes.length > 500) return { error: "Household notes must be 500 characters or fewer." };
  const { error } = await access.context.supabase.from("event_households").insert({
    event_id: access.event.id, workspace_id: access.event.workspace_id,
    name, notes, created_by: access.context.userId, updated_by: access.context.userId,
  });
  if (error?.code === "23505") return { error: "An active household with that name already exists for this event." };
  if (error) return { error: "We couldn't create this household. Please refresh and try again." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  return { message: "Household created." };
}

export async function updateEventHouseholdAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const householdId = String(formData.get("householdId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  if (!uuidPattern.test(householdId)) return { error: "This household could not be found." };
  const name = String(formData.get("name") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  if (name.length < 1 || name.length > 120) return { error: "Household name is required and must be 120 characters or fewer." };
  if (notes.length > 500) return { error: "Household notes must be 500 characters or fewer." };
  const { data, error } = await access.context.supabase.from("event_households")
    .update({ name, notes, updated_by: access.context.userId, updated_at: new Date().toISOString() })
    .eq("id", householdId).eq("event_id", eventId).select("id").maybeSingle();
  if (error?.code === "23505") return { error: "An active household with that name already exists." };
  if (error || !data) return { error: "We couldn't update this household." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  return { message: "Household details saved." };
}

export async function archiveEventHouseholdAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const householdId = String(formData.get("householdId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  if (!uuidPattern.test(householdId)) return { error: "This household could not be found." };
  const { data: guests, error: guestError } = await access.context.supabase.from("event_guests")
    .select("id").eq("event_id", eventId).eq("household_id", householdId).is("archived_at", null).limit(1);
  if (guestError) return { error: "We couldn't check this household's guest list." };
  if (guests?.length) return { error: "Move or archive the household's active guests before archiving this household." };
  const { data, error } = await access.context.supabase.from("event_households")
    .update({ archived_at: new Date().toISOString(), updated_by: access.context.userId, updated_at: new Date().toISOString() })
    .eq("id", householdId).eq("event_id", eventId).is("archived_at", null).select("id").maybeSingle();
  if (error || !data) return { error: "We couldn't archive this household." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  return { message: "Household archived. Its history is retained." };
}

export async function createEventGuestAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  const fields = readGuestFields(formData);
  if ("error" in fields) return { error: fields.error };
  if (!(await validateHousehold(access.context, eventId, access.event.workspace_id, fields.value.household_id))) {
    return { error: "Choose an active household belonging to this event." };
  }
  const { error } = await access.context.supabase.from("event_guests").insert({
    ...fields.value, event_id: access.event.id, workspace_id: access.event.workspace_id,
    created_by: access.context.userId, updated_by: access.context.userId,
  });
  if (error?.code === "23505") return { error: "This guest already appears in the same household with matching contact details." };
  if (error) return { error: "We couldn't add this guest. Please check the details and try again." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  revalidatePath("/dashboard/guests");
  return { message: "Guest added to the event directory." };
}

export async function updateEventGuestAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const guestId = String(formData.get("guestId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  if (!uuidPattern.test(guestId)) return { error: "This guest could not be found." };
  const fields = readGuestFields(formData);
  if ("error" in fields) return { error: fields.error };
  if (!(await validateHousehold(access.context, eventId, access.event.workspace_id, fields.value.household_id))) {
    return { error: "Choose an active household belonging to this event." };
  }
  const { data, error } = await access.context.supabase.from("event_guests")
    .update({ ...fields.value, updated_by: access.context.userId, updated_at: new Date().toISOString() })
    .eq("id", guestId).eq("event_id", eventId).select("id").maybeSingle();
  if (error?.code === "23505") return { error: "Another active guest in this household already has matching name and contact details." };
  if (error || !data) return { error: "We couldn't update this guest." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  return { message: "Guest details updated." };
}

async function setGuestArchived(eventId: string, guestId: string, archived: boolean): Promise<PeopleActionState> {
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  if (!uuidPattern.test(guestId)) return { error: "This guest could not be found." };
  const { data, error } = await access.context.supabase.from("event_guests")
    .update({
      archived_at: archived ? new Date().toISOString() : null,
      updated_by: access.context.userId, updated_at: new Date().toISOString(),
    })
    .eq("id", guestId).eq("event_id", eventId)
    .select("id").maybeSingle();
  if (error || !data) return { error: "We couldn't update this guest's archive status." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  return { message: archived ? "Guest archived. The audit history is retained." : "Guest restored to the active directory." };
}
export async function archiveEventGuestAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  return setGuestArchived(String(formData.get("eventId") ?? ""), String(formData.get("guestId") ?? ""), true);
}
export async function restoreEventGuestAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  return setGuestArchived(String(formData.get("eventId") ?? ""), String(formData.get("guestId") ?? ""), false);
}

export async function overrideEventGuestRsvpAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId=String(formData.get("eventId")??"");
  const guestId=String(formData.get("guestId")??"");
  const invitationId=String(formData.get("invitationId")??"");
  const response=String(formData.get("response")??"");
  const plusOneAttending=formData.get("plusOneAttending")==="on";
  const reason=String(formData.get("reason")??"");
  const allowedReasons=["host_confirmation","guest_request","manual_correction","other"];
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  if(!uuidPattern.test(guestId)||!uuidPattern.test(invitationId))return {error:"Choose an active guest with an invitation record."};
  if(!["attending","declined","undecided"].includes(response))return {error:"Choose a valid RSVP response."};
  if(plusOneAttending&&response!=="attending")return {error:"A plus-one can only be recorded with an attending response."};
  if(!allowedReasons.includes(reason))return {error:"Choose a reason for the organizer update."};
  const {error}=await access.context.supabase.rpc("override_event_guest_rsvp",{
    p_event_id:eventId,
    p_guest_id:guestId,
    p_invitation_id:invitationId,
    p_response:response,
    p_plus_one_attending:plusOneAttending,
    p_reason:reason,
  });
  if(error){
    if(error.code==="23514")return {error:"This guest is not allowed a plus-one for the selected RSVP response."};
    if(error.code==="23503")return {error:"The guest or invitation is no longer available. Refresh and try again."};
    if(error.code==="42501")return {error:"You don't have permission to change this RSVP."};
    return {error:"We couldn't save the organizer RSVP update. No change was recorded."};
  }
  revalidatePath("/dashboard/events/"+eventId+"/people");
  revalidatePath("/dashboard/events/"+eventId+"/seating");
  return {message:"Organizer RSVP update saved and added to the event history."};
}

type ImportGuestInput = {
  firstName?: unknown; lastName?: unknown; email?: unknown; phone?: unknown;
  household?: unknown; guestType?: unknown; plusOneAllowed?: unknown; notes?: unknown;
};
function cleanImportedGuest(raw: ImportGuestInput) {
  const firstName = String(raw.firstName ?? "").trim();
  const lastName = String(raw.lastName ?? "").trim();
  const emailValue = String(raw.email ?? "").trim().toLowerCase();
  const phoneValue = String(raw.phone ?? "").trim();
  const householdName = String(raw.household ?? "").trim();
  const guestType = String(raw.guestType ?? "adult").trim().toLowerCase() || "adult";
  const plusValue = String(raw.plusOneAllowed ?? "").trim().toLowerCase();
  const notes = String(raw.notes ?? "").trim();
  if (firstName.length < 1 || firstName.length > 100 || lastName.length > 100
    || emailValue.length > 254 || (emailValue && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue))
    || phoneValue.length > 40 || householdName.length > 120
    || !["adult", "child", "vendor", "other"].includes(guestType) || notes.length > 500) return null;
  return {
    first_name: firstName, last_name: lastName, email: emailValue || null,
    phone: phoneValue || null, householdName, guest_type: guestType,
    plus_one_allowed: ["true", "yes", "1"].includes(plusValue), notes,
  };
}
function importDuplicateKey(firstName: string, lastName: string, householdName: string, email: string | null) {
  return [firstName,lastName,householdName,email ?? ""].map(x=>x.trim().toLowerCase()).join("|");
}

export async function importEventGuestsAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  const rawRows = String(formData.get("rows") ?? "");
  if (rawRows.length > 1_048_576) return { error: "CSV data must be 1 MB or smaller." };
  let parsed: unknown;
  try { parsed = JSON.parse(rawRows); } catch { return { error: "The import file could not be read as CSV data." }; }
  if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 200) {
    return { error: "Choose a CSV file containing between 1 and 200 guest rows." };
  }
  const cleaned = parsed.map((row) => cleanImportedGuest((row && typeof row === "object" ? row : {}) as ImportGuestInput));
  if (cleaned.some(row => !row)) return { error: "Some rows have invalid names, email, phone, household, guest type, or notes. No guests were imported." };
  const rows = cleaned as NonNullable<(typeof cleaned)[number]>[];

  const { data: existingHouseholds, error: householdReadError } = await access.context.supabase.from("event_households")
    .select("id,name").eq("event_id", eventId).is("archived_at", null);
  if (householdReadError) return { error: "We couldn't load the current household list." };
  const householdIds = new Map<string,string>();
  for (const household of existingHouseholds ?? []) householdIds.set(household.name.trim().toLowerCase(), household.id);

  const requestedHouseholdNames = new Map<string,string>();
  for (const row of rows) {
    const name = row.householdName.trim();
    const key = name.toLowerCase();
    if (name && !requestedHouseholdNames.has(key)) requestedHouseholdNames.set(key,name);
  }
  const missingHouseholds = [...requestedHouseholdNames.entries()]
    .filter(([key])=>!householdIds.has(key))
    .map(([,name])=>name);
  if (missingHouseholds.length) {
    const { data: createdHouseholds, error: createHouseholdError } = await access.context.supabase.from("event_households")
      .insert(missingHouseholds.map(name=>({
        event_id:eventId,workspace_id:access.event.workspace_id,name,
        created_by:access.context.userId,updated_by:access.context.userId,
      }))).select("id,name");
    if (createHouseholdError) return { error: createHouseholdError.code === "23505"
      ? "A household was created at the same time. Refresh the page and retry this import."
      : "We couldn't prepare the household groups for this import." };
    for (const household of createdHouseholds ?? []) householdIds.set(household.name.trim().toLowerCase(),household.id);
  }

  const existingGuests: {first_name:string;last_name:string;email:string|null;household_id:string|null}[] = [];
  let start = 0;
  while (true) {
    const { data: page, error } = await access.context.supabase.from("event_guests")
      .select("first_name,last_name,email,household_id").eq("event_id",eventId)
      .is("archived_at",null).range(start,start+999);
    if (error) return { error: "We couldn't check the existing guest list for duplicates." };
    existingGuests.push(...(page ?? []));
    if (!page || page.length < 1000) break;
    start += 1000;
  }
  const householdNamesById = new Map((existingHouseholds ?? []).map(h=>[h.id,h.name.trim().toLowerCase()]));
  for (const [name,id] of householdIds) householdNamesById.set(id,name);
  const seen = new Set(existingGuests.map(g=>importDuplicateKey(
    g.first_name,g.last_name,householdNamesById.get(g.household_id ?? "") ?? "",g.email
  )));
  const payload = [];
  let skipped = 0;
  for (const row of rows) {
    const key = importDuplicateKey(row.first_name,row.last_name,row.householdName,row.email);
    if (seen.has(key)) { skipped++; continue; }
    seen.add(key);
    payload.push({
      event_id:eventId,workspace_id:access.event.workspace_id,
      household_id:row.householdName ? householdIds.get(row.householdName.toLowerCase()) ?? null : null,
      first_name:row.first_name,last_name:row.last_name,email:row.email,phone:row.phone,
      guest_type:row.guest_type,plus_one_allowed:row.plus_one_allowed,notes:row.notes,
      created_by:access.context.userId,updated_by:access.context.userId,
    });
  }
  if (!payload.length) {
    return { message:"No new guests were added. Matching active records were skipped.", inserted:0, skipped };
  }
  const { data: inserted, error: insertError } = await access.context.supabase.from("event_guests")
    .insert(payload).select("id");
  if (insertError) return { error: insertError.code === "23505"
    ? "A matching guest was added at the same time. Refresh and retry the import."
    : "The guest import could not be completed. No guest rows were imported." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  revalidatePath("/dashboard/guests");
  return { message:"Guest import complete.", inserted:inserted?.length ?? payload.length, skipped };
}


export async function restoreEventHouseholdAction(_previous: PeopleActionState, formData: FormData): Promise<PeopleActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const householdId = String(formData.get("householdId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  if (!uuidPattern.test(householdId)) return { error: "This household could not be found." };
  const { data, error } = await access.context.supabase.from("event_households")
    .update({ archived_at: null, updated_by: access.context.userId, updated_at: new Date().toISOString() })
    .eq("id", householdId).eq("event_id", eventId).not("archived_at", "is", null)
    .select("id").maybeSingle();
  if (error?.code === "23505") return { error: "Another active household already uses this name." };
  if (error || !data) return { error: "We couldn't restore this household." };
  revalidatePath("/dashboard/events/" + eventId + "/people");
  return { message: "Household restored." };
}


export type InvitationActionState = {
  error?: string;
  message?: string;
  token?: string;
  expiresAt?: string;
};

const publicInvitationTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export async function issueEventInvitationAction(
  _previous: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const guestId = String(formData.get("guestId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  if (!uuidPattern.test(guestId)) return { error: "This guest could not be found." };

  const { data: guest, error: guestError } = await access.context.supabase
    .from("event_guests")
    .select("id")
    .eq("id", guestId)
    .eq("event_id", eventId)
    .is("archived_at", null)
    .maybeSingle();
  if (guestError || !guest) return { error: "This active guest could not be found." };

  // The raw 256-bit token is returned once to the authorized organizer.
  // Only its SHA-256 hash is persisted in Supabase.
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const { data: invitationId, error } = await access.context.supabase.rpc("issue_event_invitation", {
    p_event_id: eventId,
    p_guest_id: guestId,
    p_token_hash: tokenHash,
    p_expires_at: expiresAt,
  });
  if (error || !invitationId) {
    return { error: "We couldn't create this invitation. Refresh the page and try again." };
  }

  revalidatePath("/dashboard/events/" + eventId + "/people");
  revalidatePath("/dashboard/invitations");
  return {
    message: "Secure invitation created. Copy the link now; the raw token is shown only once.",
    token,
    expiresAt,
  };
}

export async function revokeEventInvitationAction(
  _previous: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const invitationId = String(formData.get("invitationId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };
  if (!uuidPattern.test(invitationId)) return { error: "This invitation could not be found." };

  const { data, error } = await access.context.supabase.rpc("revoke_event_invitation", {
    p_event_id: eventId,
    p_invitation_id: invitationId,
  });
  if (error || data !== true) return { error: "We couldn't revoke this invitation. It may already be inactive." };

  revalidatePath("/dashboard/events/" + eventId + "/people");
  revalidatePath("/dashboard/invitations");
  return { message: "Invitation revoked. Its link can no longer be used." };
}

export type PublicRsvpRecord = {
  response: "attending" | "declined" | "undecided";
  plus_one_attending: boolean;
  responded_at: string;
};
export type PublicRsvpActionState = {
  error?: string;
  message?: string;
  rsvp?: PublicRsvpRecord;
};

export async function submitPublicEventRsvpAction(
  _previous: PublicRsvpActionState,
  formData: FormData,
): Promise<PublicRsvpActionState> {
  const token = String(formData.get("token") ?? "");
  const response = String(formData.get("response") ?? "");
  const plusOneAttending = formData.get("plusOneAttending") === "on";
  if (!publicInvitationTokenPattern.test(token)) {
    return { error: "This invitation is unavailable. Please ask the host for a new link." };
  }
  if (!["attending", "declined", "undecided"].includes(response)) {
    return { error: "Choose an RSVP response before submitting." };
  }
  if (plusOneAttending && response !== "attending") {
    return { error: "A plus-one can only be included with an attending response." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_public_event_rsvp", {
    p_token: token,
    p_response: response,
    p_plus_one_attending: plusOneAttending,
  });
  if (error || !data || typeof data !== "object") {
    return { error: "We couldn't save your response. Please try again." };
  }
  const result = data as {
    ok?: boolean;
    reason?: string;
    rsvp?: PublicRsvpRecord;
  };
  if (!result.ok) {
    if (result.reason === "rate_limited") {
      return { error: "Too many changes were submitted for this invitation. Please try again in 15 minutes." };
    }
    return { error: "This invitation is unavailable or has expired. Please ask the host for a new link." };
  }
  if (!result.rsvp) return { error: "We couldn't confirm the saved response. Please refresh the invitation." };
  return { message: "Your RSVP has been saved for the host.", rsvp: result.rsvp };
}


export type SeatingActionState = { error?: string; message?: string; chartId?: string };
const allowedSeatingShapes = ["round","square","rectangle","oval","banquet","u_shape","head_table","sweetheart"];

function revalidateEventSeating(eventId:string) {
  revalidatePath("/dashboard/events/" + eventId + "/seating");
  revalidatePath("/dashboard/events/" + eventId);
}

export async function createEventSeatingChartAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState> {
  const eventId=String(formData.get("eventId")??"");
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  const name=String(formData.get("name")??"").trim();
  const width=Number(formData.get("widthM")??24);
  const height=Number(formData.get("heightM")??18);
  if(name.length<1||name.length>80)return {error:"Room name must be between 1 and 80 characters."};
  if(!Number.isFinite(width)||width<3||width>200||!Number.isFinite(height)||height<3||height>200) {
    return {error:"Room dimensions must be between 3 and 200 metres."};
  }
  const {data,error}=await access.context.supabase.from("event_seating_charts").insert({
    event_id:eventId,workspace_id:access.event.workspace_id,name,width_m:width,height_m:height,
    created_by:access.context.userId,updated_by:access.context.userId,
  }).select("id").single();
  if(error||!data)return {error:error?.code==="23505"?"A room with this name already exists.":"We couldn't create this room. Refresh and try again."};
  revalidateEventSeating(eventId);
  return {message:"Room created.",chartId:data.id};
}

export async function createEventSeatingTableAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState> {
  const eventId=String(formData.get("eventId")??"");
  const chartId=String(formData.get("chartId")??"");
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  const name=String(formData.get("name")??"").trim();
  const shape=String(formData.get("shape")??"round");
  const capacity=Number(formData.get("capacity")??8);
  if(!uuidPattern.test(chartId))return {error:"Choose a valid room."};
  if(name.length<1||name.length>60)return {error:"Table name must be between 1 and 60 characters."};
  if(!allowedSeatingShapes.includes(shape))return {error:"Choose a valid table shape."};
  if(!Number.isInteger(capacity)||capacity<1||capacity>40)return {error:"Table capacity must be between 1 and 40 seats."};
  const {data:chart,error:chartError}=await access.context.supabase.from("event_seating_charts")
    .select("id").eq("id",chartId).eq("event_id",eventId).maybeSingle();
  if(chartError||!chart)return {error:"This room is unavailable. Refresh and choose another room."};
  const {error}=await access.context.supabase.from("event_seating_tables").insert({
    event_id:eventId,workspace_id:access.event.workspace_id,chart_id:chartId,name,shape,capacity,
    created_by:access.context.userId,updated_by:access.context.userId,
  });
  if(error)return {error:"We couldn't add this table. Check that its name is valid and try again."};
  revalidateEventSeating(eventId);
  return {message:name+" added to the room."};
}

export async function updateEventSeatingTableAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState> {
  const eventId=String(formData.get("eventId")??"");
  const tableId=String(formData.get("tableId")??"");
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  const name=String(formData.get("name")??"").trim();
  const shape=String(formData.get("shape")??"round");
  const capacity=Number(formData.get("capacity")??8);
  if(!uuidPattern.test(tableId))return {error:"This table could not be found."};
  if(name.length<1||name.length>60||!allowedSeatingShapes.includes(shape)||!Number.isInteger(capacity)||capacity<1||capacity>40) {
    return {error:"Check the table name, shape, and capacity."};
  }
  const {data,error}=await access.context.supabase.from("event_seating_tables")
    .update({name,shape,capacity,updated_by:access.context.userId,updated_at:new Date().toISOString()})
    .eq("id",tableId).eq("event_id",eventId).select("id").maybeSingle();
  if(error?.code==="23514")return {error:"Capacity cannot be reduced below the seats already assigned, including plus-ones."};
  if(error||!data)return {error:"We couldn't update this table."};
  revalidateEventSeating(eventId);
  return {message:"Table settings saved."};
}

export async function updateEventSeatingTablePositionAction(eventId:string,tableId:string,positionX:number,positionY:number):Promise<SeatingActionState> {
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  if(!uuidPattern.test(tableId))return {error:"This table could not be found."};
  if(!Number.isFinite(positionX)||!Number.isFinite(positionY)||positionX<0||positionX>100||positionY<0||positionY>100) {
    return {error:"Choose a position inside the room."};
  }
  const x=Math.round(Math.min(96,Math.max(4,positionX))*100)/100;
  const y=Math.round(Math.min(94,Math.max(6,positionY))*100)/100;
  const {data,error}=await access.context.supabase.from("event_seating_tables")
    .update({position_x:x,position_y:y,updated_by:access.context.userId,updated_at:new Date().toISOString()})
    .eq("id",tableId).eq("event_id",eventId).select("id").maybeSingle();
  if(error||!data)return {error:"We couldn't save this table position. Refresh and try again."};
  revalidateEventSeating(eventId);
  return {message:"Table position saved."};
}

export async function deleteEventSeatingTableAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState> {
  const eventId=String(formData.get("eventId")??"");
  const tableId=String(formData.get("tableId")??"");
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  if(!uuidPattern.test(tableId))return {error:"This table could not be found."};
  const {data,error}=await access.context.supabase.from("event_seating_tables")
    .delete().eq("id",tableId).eq("event_id",eventId).select("id").maybeSingle();
  if(error?.code==="23503")return {error:"Remove or move the assigned guests before deleting this table."};
  if(error||!data)return {error:"We couldn't remove this table."};
  revalidateEventSeating(eventId);
  return {message:"Empty table removed."};
}

export async function assignEventGuestToTableAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState> {
  const eventId=String(formData.get("eventId")??"");
  const guestId=String(formData.get("guestId")??"");
  const tableId=String(formData.get("tableId")??"");
  const seatValue=String(formData.get("seatNumber")??"").trim();
  const seatNumber=seatValue?Number(seatValue):null;
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  if(!uuidPattern.test(guestId)||!uuidPattern.test(tableId))return {error:"Choose an active guest and a table."};
  if(seatNumber!==null&&(!Number.isInteger(seatNumber)||seatNumber<1||seatNumber>40))return {error:"Choose a valid seat number."};
  const {error}=await access.context.supabase.from("event_seating_assignments").insert({
    event_id:eventId,workspace_id:access.event.workspace_id,guest_id:guestId,table_id:tableId,seat_number:seatNumber,
    created_by:access.context.userId,updated_by:access.context.userId,
  });
  if(error?.code==="23505")return {error:"This guest already has a table assignment. Refresh the planner before assigning again."};
  if(error?.code==="23514")return {error:error.message.toLowerCase().includes("declined")?"Guests who declined cannot be seated.":"The selected table does not have enough seats for this guest and any attending plus-one."};
  if(error)return {error:"We couldn't assign this guest. Refresh the planner and try again."};
  revalidateEventSeating(eventId);
  return {message:"Guest assigned to the selected table."};
}

export async function removeEventGuestSeatingAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState> {
  const eventId=String(formData.get("eventId")??"");
  const assignmentId=String(formData.get("assignmentId")??"");
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  if(!uuidPattern.test(assignmentId))return {error:"This seat assignment could not be found."};
  const {data,error}=await access.context.supabase.from("event_seating_assignments")
    .delete().eq("id",assignmentId).eq("event_id",eventId).select("id").maybeSingle();
  if(error||!data)return {error:"We couldn't remove this guest from the table."};
  revalidateEventSeating(eventId);
  return {message:"Guest returned to the unassigned list."};
}


export async function assignEventHouseholdToTableAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState> {
  const eventId=String(formData.get("eventId")??"");
  const householdId=String(formData.get("householdId")??"");
  const tableId=String(formData.get("tableId")??"");
  const access=await getEditableEvent(eventId);
  if("error" in access)return {error:access.error};
  if(!uuidPattern.test(householdId)||!uuidPattern.test(tableId))return {error:"Choose an active household and a table."};

  const {data,error}=await access.context.supabase.rpc("assign_event_household_to_table",{
    p_event_id:eventId,
    p_household_id:householdId,
    p_table_id:tableId,
  });
  if(error){
    const message=error.message.toLowerCase();
    if(message.includes("different tables"))return {error:"This household is already split across tables. Remove or move its current assignments to one table before using group seating."};
    if(message.includes("does not have enough seats")||message.includes("no consecutive numbered seats")){
      return {error:"The selected table cannot fit the whole household, including attending plus-ones. No household members were moved."};
    }
    if(error.code==="23505")return {error:"A household member was assigned by another organizer. Refresh the planner and try again."};
    if(error.code==="42501")return {error:"You don't have permission to seat this household."};
    if(error.code==="23503")return {error:"The household or selected table is no longer available. Refresh the planner."};
    if(error.code==="23514")return {error:"The household could not be seated together. Check existing assignments and available seats; no partial placement was saved."};
    return {error:"We couldn't seat this household. Refresh the planner and try again."};
  }
  const result=(data??{}) as {household_name?:string;member_count?:number;assigned_count?:number;already_assigned_count?:number};
  const name=typeof result.household_name==="string"?result.household_name:"Household";
  const assigned=Number(result.assigned_count??0);
  const memberCount=Number(result.member_count??0);
  const message=assigned===0
    ? name+" is already seated together ("+memberCount+" active members)."
    : assigned+" household member(s) seated together at one table.";
  revalidateEventSeating(eventId);
  return {message};
}

export type SeatingVersionRecord = {id:string;name:string;created_at:string;chart_count:number;table_count:number;assignment_count:number;snapshot:{format_version?:number;charts:{id:string;name:string;width_m:number;height_m:number}[];tables:{id:string;chart_id:string;name:string;shape:string;capacity:number;position_x:number;position_y:number}[];assignments:{id:string;guest_id:string;table_id:string;seat_number:number|null}[]}};
export async function createEventSeatingVersionAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState>{
 const eventId=String(formData.get("eventId")??""),name=String(formData.get("name")??"").trim();const access=await getEditableEvent(eventId);if("error"in access)return{error:access.error};if(name.length<1||name.length>80)return{error:"Version name must be between 1 and 80 characters."};
 const{data,error}=await access.context.supabase.rpc("create_event_seating_version",{p_event_id:eventId,p_name:name});if(error)return{error:error.message.includes("50 saved")?"This event has reached 50 saved versions. Delete an older version first.":"We couldn't save this seating version."};revalidateEventSeating(eventId);return{message:"Seating version saved.",chartId:typeof data==="string"?data:undefined};
}
export async function restoreEventSeatingVersionAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState>{
 const eventId=String(formData.get("eventId")??""),versionId=String(formData.get("versionId")??"");const access=await getEditableEvent(eventId);if("error"in access)return{error:access.error};if(!uuidPattern.test(versionId))return{error:"Choose a valid saved version."};
 const{error}=await access.context.supabase.rpc("restore_event_seating_version",{p_event_id:eventId,p_version_id:versionId});if(error){if(error.code==="23514")return{error:"This version references a guest who has since been archived or declined. No changes were made."};if(error.code==="23503")return{error:"This saved version is no longer available or references a removed room/table."};return{error:"We couldn't restore this version. No partial changes were saved."};}revalidateEventSeating(eventId);return{message:"Seating plan restored. A safety copy of the previous plan was saved."};
}
export async function deleteEventSeatingVersionAction(_previous:SeatingActionState,formData:FormData):Promise<SeatingActionState>{
 const eventId=String(formData.get("eventId")??""),versionId=String(formData.get("versionId")??"");const access=await getEditableEvent(eventId);if("error"in access)return{error:access.error};if(!uuidPattern.test(versionId))return{error:"Choose a valid saved version."};const{data,error}=await access.context.supabase.rpc("delete_event_seating_version",{p_event_id:eventId,p_version_id:versionId});if(error||data!==true)return{error:"We couldn't delete this saved version."};revalidateEventSeating(eventId);return{message:"Saved version deleted."};
}


export async function undoEventSeatingChangeAction(
  _previous: SeatingActionState,
  formData: FormData,
): Promise<SeatingActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };

  const { data, error } = await access.context.supabase.rpc("undo_event_seating_change", {
    p_event_id: eventId,
  });
  if (error) {
    return {
      error: error.code === "40001"
        ? "The seating plan changed after this history entry. Refresh the planner before trying again."
        : "We couldn't undo this seating change. The current plan was left unchanged.",
    };
  }
  const result = (data ?? {}) as { changed?: boolean; summary?: string; change_count?: number; message?: string };
  if (!result.changed) return { message: result.message ?? "There is no seating change to undo." };
  revalidateEventSeating(eventId);
  return { message: "Undid " + (result.summary ?? "the latest seating change") + "." };
}

export async function redoEventSeatingChangeAction(
  _previous: SeatingActionState,
  formData: FormData,
): Promise<SeatingActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const access = await getEditableEvent(eventId);
  if ("error" in access) return { error: access.error };

  const { data, error } = await access.context.supabase.rpc("redo_event_seating_change", {
    p_event_id: eventId,
  });
  if (error) {
    return {
      error: error.code === "40001"
        ? "The seating plan changed after this history entry. Refresh the planner before trying again."
        : "We couldn't redo this seating change. The current plan was left unchanged.",
    };
  }
  const result = (data ?? {}) as { changed?: boolean; summary?: string; change_count?: number; message?: string };
  if (!result.changed) return { message: result.message ?? "There is no seating change to redo." };
  revalidateEventSeating(eventId);
  return { message: "Redid " + (result.summary ?? "the latest seating change") + "." };
}
