import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export default async function ClientEventPage({params}:{params:Promise<{eventId:string}>}){
 const {eventId}=await params,supabase=await createClient();
 const {data:event,error}=await supabase.from("events").select("id,title,kind,event_date,venue,timezone,status,description").eq("id",eventId).is("archived_at",null).maybeSingle();
 if(error||!event)notFound();
 const dateLabel=event.event_date?new Intl.DateTimeFormat("en",{dateStyle:"full",timeZone:"UTC"}).format(new Date(event.event_date+"T00:00:00Z")):"To be confirmed";
 return <div className="client-page"><Link className="client-back" href="/client">← All assigned events</Link><section className="client-event-detail"><div className="dash-eyebrow">YOUR EVENT BRIEF · {event.kind.toUpperCase()}</div><h1>{event.title}</h1><dl><div><dt>Event date</dt><dd>{dateLabel}</dd></div><div><dt>Venue</dt><dd>{event.venue||"To be confirmed"}</dd></div><div><dt>Planning status</dt><dd>{event.status.replaceAll("_"," ")}</dd></div></dl>{event.description?<div className="client-description"><h2>About the event</h2><p>{event.description}</p></div>:null}<p className="client-detail-note">For changes to event details, please contact your organizer. This client view is read-only.</p></section></div>;
}
