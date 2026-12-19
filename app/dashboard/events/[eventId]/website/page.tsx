import { notFound } from "next/navigation";
import { getCurrentEvent } from "@/lib/supabase/data";
import { createClient } from "@/lib/supabase/server";
import { WebsiteBuilder } from "./website-builder";

export default async function EventWebsitePage({params}:{params:Promise<{eventId:string}>}) {
 const {eventId}=await params;
 const event=await getCurrentEvent(eventId);
 if(!event || event.archived_at) notFound();
 const supabase=await createClient();
 const {data:website}=await supabase.from("event_websites")
  .select("slug,template_key,site_title,headline,host_names,welcome_message,show_event_date,show_venue,status,published_slug,cover_image_path,published_content")
  .eq("event_id",eventId).maybeSingle();
 let coverImageUrl:string|null=null;
 if(website?.cover_image_path){
  const {data}=await supabase.storage.from("evendia-event-media").createSignedUrl(website.cover_image_path,3600);
  coverImageUrl=data?.signedUrl??null;
 }
 const publishedSnapshot = website?.published_content as Record<string, unknown> | null;
 const publishedCoverImagePath = typeof publishedSnapshot?.coverImagePath === "string"
  ? publishedSnapshot.coverImagePath : null;
 return <div className="dash-page">
  <div className="dash-eyebrow">EVENT WEBSITE STUDIO</div>
  <h1>Make it <em>yours.</em></h1>
  <p className="website-builder-intro">Choose a look, shape your welcome, and preview your event page privately before publishing.</p>
  <WebsiteBuilder event={event} website={website} coverImageUrl={coverImageUrl} publishedCoverImagePath={publishedCoverImagePath}/>
 </div>;
}
