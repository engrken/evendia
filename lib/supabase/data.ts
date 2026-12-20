import "server-only";
import { createClient } from "./server";
import type { EventRecord } from "./types";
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
