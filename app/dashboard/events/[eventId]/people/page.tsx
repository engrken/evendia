import { notFound, redirect } from "next/navigation";
import { getCurrentEvent, getCurrentUserId } from "@/lib/supabase/data";
import { EventPeopleManager } from "./people-manager";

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

  if (tab === "invitations") {
    return <div className="dash-page event-people-page">
      <div className="back-row"><a href={"/dashboard/events/" + encodeURIComponent(event.id) + "/people"}>← Back to guest directory</a><span>INVITATION DELIVERY</span></div>
      <div className="dash-eyebrow">{event.title.toUpperCase()}</div><h1>Invitations <em>and RSVP.</em></h1>
      <section className="people-table-panel people-invitations-gate">
        <div className="people-panel-heading"><div><span className="dash-eyebrow">SECURITY GATE</span><h2>Recipient invitations are not active yet</h2></div><span>NOT SENT</span></div>
        <p>Guest contact records are now stored privately. Shareable invitations remain disabled until Evendia completes high-entropy token generation, hashed token storage, recipient-scoped access, expiry and revocation, request throttling, and the private RSVP write path. Email delivery will follow after verified SMTP is configured.</p>
        <p>No message has been sent and no public guest link has been issued.</p>
      </section>
    </div>;
  }

  const [guestResult, householdResult, archivedGuestResult, archivedHouseholdResult, auditResult] = await Promise.all([
    context.supabase.from("event_guests")
      .select("id,household_id,first_name,last_name,email,phone,guest_type,plus_one_allowed,notes,created_at")
      .eq("event_id", eventId).is("archived_at", null).order("last_name").order("first_name"),
    context.supabase.from("event_households")
      .select("id,name,notes,created_at").eq("event_id", eventId).is("archived_at", null).order("name"),
    context.supabase.from("event_guests")
      .select("id,household_id,first_name,last_name,email,phone,guest_type,plus_one_allowed,notes,created_at")
      .eq("event_id", eventId).not("archived_at", "is", null).order("archived_at", { ascending: false }).limit(100),
    context.supabase.from("event_households")
      .select("id,name,notes,created_at").eq("event_id", eventId).not("archived_at", "is", null).order("archived_at", { ascending: false }).limit(100),
    context.supabase.from("event_guest_audit")
      .select("id,entity_type,entity_id,action,changed_fields,created_at")
      .eq("event_id", eventId).order("created_at", { ascending: false }).limit(25),
  ]);
  const loadError = guestResult.error || householdResult.error || archivedGuestResult.error || archivedHouseholdResult.error || auditResult.error;
  if (loadError) {
    return <div className="dash-page"><p className="people-action-error" role="alert">We couldn't load this event's guest records. Please refresh and try again.</p></div>;
  }
  return <EventPeopleManager
    event={{id:event.id,name:event.title,date:event.event_date??"",venue:event.venue??""}}
    guests={guestResult.data??[]}
    households={householdResult.data??[]}
    archivedGuests={archivedGuestResult.data??[]}
    archivedHouseholds={archivedHouseholdResult.data??[]}
    audit={auditResult.data??[]}
  />;
}
