import "server-only";
import { createClient } from "./server";
import type { EventRecord } from "./types";
import { loadAllRows } from "./pagination";
import {getActiveWorkspaceId} from "./workspace-context";

export async function getCurrentUserId() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { supabase, userId: data.claims.sub as string, claims: data.claims };
}

export async function listCurrentEvents(includeArchived = false): Promise<EventRecord[]> {
  const context = await getCurrentUserId();
  if (!context) return [];
  const { supabase, userId } = context;
  const { data: memberships, error: membershipError } = await supabase
    .from("workspace_members").select("workspace_id").eq("user_id", userId);
  if (membershipError || !memberships?.length) return [];
  const workspaceId=await getActiveWorkspaceId(supabase,userId,memberships.map(item=>item.workspace_id));
  if(!workspaceId)return [];
  let query = supabase.from("events")
    .select("id,workspace_id,title,kind,event_date,venue,timezone,status,description,created_at,archived_at,archived_by")
    .eq("workspace_id",workspaceId).order("created_at", { ascending: false });
  query = includeArchived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  const { data, error } = await query;
  if (error || !data) return [];
  return data as EventRecord[];
}

export async function getCurrentEvent(eventId: string): Promise<EventRecord | null> {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(eventId)) return null;
  const context = await getCurrentUserId();
  if (!context) return null;
  const workspaceId=await getActiveWorkspaceId(context.supabase,context.userId);
  if(!workspaceId)return null;
  const { data, error } = await context.supabase.from("events")
    .select("id,workspace_id,title,kind,event_date,venue,timezone,status,description,created_at,archived_at,archived_by")
    .eq("workspace_id",workspaceId).eq("id", eventId).maybeSingle();
  if (error || !data) return null;
  return data as EventRecord;
}


export type OrganizerEventInsight = {
  eventId: string;
  guestCount: number;
  activeInvitations: number;
  responsesReceived: number;
  attending: number;
  declined: number;
  undecided: number;
  plusOneSeats: number;
  seatingPlans: number;
  tasksTotal: number;
  tasksCompleted: number;
  scheduleItems: number;
  websitePublished: boolean;
  readinessScore: number;
};

export type OrganizerDashboardInsights = {
  events: OrganizerEventInsight[];
  totals: {
    totalGuests: number;
    activeInvitations: number;
    responsesReceived: number;
    attending: number;
    declined: number;
    undecided: number;
    awaitingResponse: number;
    plusOneSeats: number;
    confirmedSeats: number;
    responseRate: number;
    seatingPlans: number;
    eventsWithSeating: number;
    publishedWebsites: number;
    tasksOpen: number;
    tasksCompleted: number;
    scheduledMoments: number;
    eventsWithTimeline: number;
  };
};

export async function getCurrentOrganizerDashboardInsights(events: EventRecord[]): Promise<OrganizerDashboardInsights | null> {
  if (!events.length) {
    return {
      events: [],
      totals: {
        totalGuests: 0, activeInvitations: 0, responsesReceived: 0,
        attending: 0, declined: 0, undecided: 0, awaitingResponse: 0,
        plusOneSeats: 0, confirmedSeats: 0, responseRate: 0,
        seatingPlans: 0, eventsWithSeating: 0, publishedWebsites: 0, tasksOpen: 0, tasksCompleted: 0, scheduledMoments: 0, eventsWithTimeline: 0,
      },
    };
  }

  const context = await getCurrentUserId();
  if (!context) return null;
  const workspaceId = events[0].workspace_id;
  if (events.some((event) => event.workspace_id !== workspaceId)) return null;

  const { data: membership, error: membershipError } = await context.supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", context.userId)
    .maybeSingle();
  if (membershipError || !membership || !["owner", "admin", "planner", "editor"].includes(membership.role)) return null;

  // These projections deliberately exclude guest contact data and invitation bearer-token hashes.
  const [guestResult, invitationResult, rsvpResult, seatingResult, websiteResult, taskResult, scheduleResult] = await Promise.all([
    loadAllRows(async (from, to) => await context.supabase.from("event_guests")
      .select("id,event_id").eq("workspace_id", workspaceId).is("archived_at", null)
      .order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_invitations")
      .select("id,event_id,expires_at,revoked_at").eq("workspace_id", workspaceId)
      .order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_guest_rsvps")
      .select("id,event_id,response,plus_one_attending").eq("workspace_id", workspaceId)
      .order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_seating_charts")
      .select("id,event_id").eq("workspace_id", workspaceId).order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_websites")
      .select("id,event_id,status").eq("workspace_id", workspaceId).order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_planning_tasks")
      .select("id,event_id,status").eq("workspace_id", workspaceId).is("archived_at", null).order("id").range(from, to)),
    loadAllRows(async (from, to) => await context.supabase.from("event_schedule_items")
      .select("id,event_id,status").eq("workspace_id", workspaceId).is("archived_at", null).order("id").range(from, to)),
  ]);

  if ([guestResult, invitationResult, rsvpResult, seatingResult, websiteResult, taskResult, scheduleResult].some((result) => result.error)) return null;

  const eventIds = new Set(events.map((event) => event.id));
  const perEvent = new Map<string, {
    guestCount: number; activeInvitations: number; responsesReceived: number;
    attending: number; declined: number; undecided: number; plusOneSeats: number;
    seatingPlans: number; tasksTotal: number; tasksCompleted: number; scheduleItems: number; websitePublished: boolean;
  }>();
  for (const event of events) {
    perEvent.set(event.id, {
      guestCount: 0, activeInvitations: 0, responsesReceived: 0,
      attending: 0, declined: 0, undecided: 0, plusOneSeats: 0,
      seatingPlans: 0, tasksTotal: 0, tasksCompleted: 0, scheduleItems: 0, websitePublished: false,
    });
  }

  for (const guest of guestResult.data ?? []) {
    if (eventIds.has(guest.event_id)) perEvent.get(guest.event_id)!.guestCount += 1;
  }
  const now = Date.now();
  for (const invitation of invitationResult.data ?? []) {
    if (eventIds.has(invitation.event_id) && !invitation.revoked_at && new Date(invitation.expires_at).getTime() > now) {
      perEvent.get(invitation.event_id)!.activeInvitations += 1;
    }
  }
  for (const rsvp of rsvpResult.data ?? []) {
    if (!eventIds.has(rsvp.event_id)) continue;
    const item = perEvent.get(rsvp.event_id)!;
    item.responsesReceived += 1;
    if (rsvp.response === "attending") {
      item.attending += 1;
      if (rsvp.plus_one_attending) item.plusOneSeats += 1;
    } else if (rsvp.response === "declined") item.declined += 1;
    else if (rsvp.response === "undecided") item.undecided += 1;
  }
  for (const chart of seatingResult.data ?? []) {
    if (eventIds.has(chart.event_id)) perEvent.get(chart.event_id)!.seatingPlans += 1;
  }
  for (const task of taskResult.data ?? []) {
    if (!eventIds.has(task.event_id)) continue;
    const item = perEvent.get(task.event_id)!;
    item.tasksTotal += 1;
    if (task.status === "done") item.tasksCompleted += 1;
  }
  for (const scheduleItem of scheduleResult.data ?? []) {
    if (eventIds.has(scheduleItem.event_id)) perEvent.get(scheduleItem.event_id)!.scheduleItems += 1;
  }
  for (const website of websiteResult.data ?? []) {
    if (eventIds.has(website.event_id) && website.status === "published") perEvent.get(website.event_id)!.websitePublished = true;
  }

  const eventInsights = events.map((event) => {
    const item = perEvent.get(event.id)!;
    const completedSteps = [
      Boolean(event.event_date && event.venue),
      item.guestCount > 0,
      item.guestCount > 0 && item.activeInvitations >= item.guestCount,
      item.seatingPlans > 0,
      item.tasksTotal > 0 && item.tasksCompleted === item.tasksTotal,
      item.scheduleItems > 0,
    ].filter(Boolean).length;
    return { eventId: event.id, ...item, readinessScore: Math.round(completedSteps / 6 * 100) };
  });
  const sum = (key: "guestCount" | "activeInvitations" | "responsesReceived" | "attending" | "declined" | "undecided" | "plusOneSeats" | "seatingPlans" | "tasksTotal" | "tasksCompleted" | "scheduleItems") =>
    eventInsights.reduce((total, item) => total + item[key], 0);
  const totalGuests = sum("guestCount");
  const responsesReceived = sum("responsesReceived");
  const eventsWithSeating = eventInsights.filter((item) => item.seatingPlans > 0).length;
  const publishedWebsites = eventInsights.filter((item) => item.websitePublished).length;
  const eventsWithTimeline = eventInsights.filter((item) => item.scheduleItems > 0).length;

  return {
    events: eventInsights,
    totals: {
      totalGuests,
      activeInvitations: sum("activeInvitations"),
      responsesReceived,
      attending: sum("attending"),
      declined: sum("declined"),
      undecided: sum("undecided"),
      awaitingResponse: Math.max(0, totalGuests - responsesReceived),
      plusOneSeats: sum("plusOneSeats"),
      confirmedSeats: sum("attending") + sum("plusOneSeats"),
      responseRate: totalGuests ? Math.min(100, Math.round((responsesReceived / totalGuests) * 100)) : 0,
      seatingPlans: sum("seatingPlans"),
      eventsWithSeating,
      publishedWebsites,
      tasksOpen: Math.max(0, sum("tasksTotal") - sum("tasksCompleted")),
      tasksCompleted: sum("tasksCompleted"),
      scheduledMoments: sum("scheduleItems"),
      eventsWithTimeline,
    },
  };
}
