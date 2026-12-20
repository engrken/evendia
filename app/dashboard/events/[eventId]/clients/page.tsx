import Link from "next/link";
import {notFound} from "next/navigation";
import {getCurrentEvent,getCurrentUserId} from "@/lib/supabase/data";
import {ClientAccessManager} from "./client-access-manager";
import "./clients.css";

type AccessData={members?:{user_id:string;email:string|null;granted_at:string}[];invites?:{id:string;email:string;created_at:string;expires_at:string}[]};
export default async function EventClientsPage({params}:{params:Promise<{eventId:string}>}){
 const {eventId}=await params,context=await getCurrentUserId();
 if(!context)notFound();
 const event=await getCurrentEvent(eventId);
 if(!event||event.archived_at)notFound();
 const {data:membership,error:membershipError}=await context.supabase.from("workspace_members").select("role").eq("workspace_id",event.workspace_id).eq("user_id",context.userId).maybeSingle();
 if(membershipError||!membership||!["owner","admin"].includes(membership.role))notFound();
 const {data,error}=await context.supabase.rpc("list_event_client_access",{p_event_id:eventId});
 if(error)throw new Error("Unable to load client access for this event.");
 const access=(data??{}) as AccessData;
 return <div className="dash-page client-access-page">
  <div className="back-row"><Link href={"/dashboard/events/"+encodeURIComponent(event.id)}>← Back to event</Link><span>PRIVATE EVENT ACCESS</span></div>
  <div className="client-access-heading"><div className="dash-eyebrow">CLIENT COLLABORATION</div><h1>Who can see <em>{event.title}?</em></h1><p>Client access is separate from guest invitations. Clients can view only the event brief assigned to their account. They cannot access your guest list, invitations, internal notes, or seating controls.</p></div>
  <ClientAccessManager eventId={eventId} members={access.members??[]} invites={access.invites??[]}/>
 </div>;
}
