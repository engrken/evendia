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
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|png|webp)$/i.test(parts[2]);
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

  const { data: event, error: eventError } = await context.supabase.from("events")
    .select("id,workspace_id,title,kind,event_date,venue,timezone,archived_at")
    .eq("id", eventId).maybeSingle();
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
  const { data: event } = await context.supabase.from("events").select("workspace_id").eq("id", eventId).maybeSingle();
  if (!event) return { error: "This event could not be found." };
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

  const { data: event, error: eventError } = await context.supabase.from("events")
    .select("id,workspace_id,title,archived_at").eq("id", eventId).maybeSingle();
  if (eventError || !event || event.archived_at) return { error: "This event is unavailable or archived." };

  const { data: membership } = await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (!membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) {
    return { error: "You don't have permission to change this event website." };
  }

  const pathPattern = new RegExp("^" + event.workspace_id + "/" + event.id + "/[0-9a-f-]{36}\\.(jpg|png|webp)$", "i");
  if (!pathPattern.test(path)) return { error: "The uploaded image path is invalid for this event." };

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
  const { data: event } = await context.supabase.from("events")
    .select("workspace_id,archived_at").eq("id", eventId).maybeSingle();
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
