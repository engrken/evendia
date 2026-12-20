import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
export default async function ClientOverviewPage(){
 const supabase=await createClient(),{data:claims}=await supabase.auth.getClaims(),userId=claims?.claims?.sub;
 if(!userId)return null;
 const {data:memberships,error:membershipError}=await supabase.from("event_client_members").select("event_id,granted_at").eq("user_id",userId).eq("status","active");
 if(membershipError)return <section className="client-panel"><h1>We couldn't load your events.</h1><p>Please refresh the page or contact your event organizer.</p></section>;
 const eventIds=[...new Set((memberships??[]).map(m=>m.event_id))];
 const {data:events,error:eventError}=eventIds.length?await supabase.from("events").select("id,title,kind,event_date,venue,timezone,status,description").in("id",eventIds).is("archived_at",null).order("event_date",{ascending:true,nullsFirst:false}):{data:[],error:null};
 return <div className="client-page"><div className="client-heading"><div className="dash-eyebrow">YOUR CLIENT SPACE</div><h1>Your event,<br/><em>thoughtfully brought together.</em></h1><p>Here are the active events your organizer has shared with this account.</p></div>
  {eventError?<section className="client-panel"><h2>Event details are temporarily unavailable.</h2><p>Please refresh the page or contact your event organizer.</p></section>:null}
  {!eventError&&!events?.length?<section className="client-panel client-empty"><span>✧</span><h2>No active events yet.</h2><p>Your event organizer will assign an event to this account when access is ready.</p></section>:null}
  {!eventError&&events?.length?<div className="client-event-grid">{events.map(event=><article className="client-event-card" key={event.id}><div className="client-event-kicker">{event.kind.replaceAll("_"," ").toUpperCase()} · PRIVATE EVENT</div><h2>{event.title}</h2><p>{event.event_date?new Intl.DateTimeFormat("en",{dateStyle:"long",timeZone:"UTC"}).format(new Date(event.event_date+"T00:00:00Z")):"Date to be confirmed"}</p><p>{event.venue||"Venue details to be confirmed"}</p><Link href={"/client/events/"+encodeURIComponent(event.id)}>View event details →</Link></article>)}</div>:null}
  <div className="client-boundary"><strong>Private, event-specific access</strong><p>This portal currently shows your event brief only. It does not expose your organizer's workspace, guest contact list, invitations, internal notes, or seating administration.</p></div>
 </div>;
}
