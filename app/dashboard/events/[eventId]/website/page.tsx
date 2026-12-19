import { notFound } from "next/navigation";
import { getCurrentEvent } from "@/lib/supabase/data";
import { WebsiteBuilder } from "./website-builder";

export default async function EventWebsitePage({params}:{params:Promise<{eventId:string}>}) {
 const {eventId}=await params;
 const event=await getCurrentEvent(eventId);
 if(!event || event.archived_at) notFound();
 const context=await (await import("@/lib/supabase/server")).createClient();
 const {data:website}=await context.from("event_websites").select("*").eq("event_id",eventId).maybeSingle();
 return <div className="dash-page">
  <div className="dash-eyebrow">EVENT WEBSITE STUDIO</div>
  <h1>Make it <em>yours.</em></h1>
  <p className="website-builder-intro">Choose a look, shape your welcome, and preview your public event page before publishing.</p>
  <WebsiteBuilder event={event} website={website}/>
 </div>;
}
