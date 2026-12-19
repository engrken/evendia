import { notFound, redirect } from "next/navigation";
import { getCurrentEvent, getCurrentUserId } from "@/lib/supabase/data";
import { EventPeopleManager } from "./people-manager";
import { loadAllRows } from "@/lib/supabase/pagination";

export default async function EventPeoplePage({ params, searchParams }: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { eventId } = await params;
  const { tab } = await searchParams;
  const event = await getCurrentEvent(eventId);
  if (!event) notFound();
  if (event.archived_at) redirect("/dashboard/events/" + encodeURIComponent(event.id));

  const context = await getCurrentUserId();
  if (!context) redirect("/auth/sign-in");
  const { data: membership } = await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id", event.workspace_id).eq("user_id", context.userId).maybeSingle();
  if (!membership || !["owner","admin","planner","editor"].includes(membership.role)) {
    return <div className="dash-page"><div className="people-preview-alert"><span>🔒</span><p><strong>Guest details are restricted.</strong> Your workspace role does not include access to guest names or contact information. Ask an owner, admin, planner, or editor to manage the guest directory.</p></div></div>;
  }

  const [guestResult, householdResult, archivedGuestResult, archivedHouseholdResult, auditResult, invitationResult, rsvpResult, rsvpAuditResult] = await Promise.all([
    loadAllRows(async(from,to)=>await context.supabase.from("event_guests")
      .select("id,household_id,first_name,last_name,email,phone,guest_type,plus_one_allowed,notes,created_at")
      .eq("event_id",eventId).is("archived_at",null).order("last_name").order("first_name").order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_households")
      .select("id,name,notes,created_at").eq("event_id",eventId).is("archived_at",null).order("name").order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_guests")
      .select("id,household_id,first_name,last_name,email,phone,guest_type,plus_one_allowed,notes,created_at")
      .eq("event_id",eventId).not("archived_at","is",null).order("archived_at",{ascending:false}).order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_households")
      .select("id,name,notes,created_at").eq("event_id",eventId).not("archived_at","is",null).order("archived_at",{ascending:false}).order("id").range(from,to)),
    context.supabase.from("event_guest_audit")
      .select("id,entity_type,entity_id,action,changed_fields,created_at")
      .eq("event_id",eventId).order("created_at",{ascending:false}).limit(25),
    loadAllRows(async(from,to)=>await context.supabase.from("event_invitations")
      .select("id,guest_id,expires_at,revoked_at,created_at")
      .eq("event_id",eventId).order("created_at",{ascending:false}).order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_guest_rsvps")
      .select("guest_id,invitation_id,response,plus_one_attending,responded_at")
      .eq("event_id",eventId).order("guest_id").range(from,to)),
    context.supabase.from("event_guest_rsvp_audit")
      .select("id,guest_id,invitation_id,previous_invitation_id,action,actor_type,actor_id,previous_response,response,previous_plus_one_attending,plus_one_attending,reason,created_at")
      .eq("event_id",eventId).order("created_at",{ascending:false}).limit(50),
  ]);
  const loadError = guestResult.error || householdResult.error || archivedGuestResult.error || archivedHouseholdResult.error || auditResult.error || invitationResult.error || rsvpResult.error || rsvpAuditResult.error;
  if (loadError) {
    return <div className="dash-page"><p className="people-action-error" role="alert">We couldn't load this event's guest records. Please refresh and try again.</p></div>;
  }
  return <EventPeopleManager
    event={{id:event.id,name:event.title,date:event.event_date??"",venue:event.venue??""}}
    guests={guestResult.data??[]}
    households={householdResult.data??[]}
    archivedGuests={archivedGuestResult.data??[]}
    archivedHouseholds={archivedHouseholdResult.data??[]}
    invitations={(invitationResult.data??[]).map(item=>({
      ...item,
      is_active: !item.revoked_at && new Date(item.expires_at).getTime() > Date.now(),
    }))}
    rsvps={rsvpResult.data??[]}
    audit={auditResult.data??[]}
    rsvpAudit={rsvpAuditResult.data??[]}
    tab={tab === "invitations" ? "invitations" : "guests"}
  />;
}
