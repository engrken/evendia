import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {PublicEventSafetyReport} from "../public-event-safety-report";

type PublicContent={template:string;siteTitle:string;headline:string;hostNames:string|null;welcomeMessage:string;eventKind:string;eventDate:string|null;venue:string|null;timezone:string;coverImagePath?:string};
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params;
 const supabase=await createClient();
 const {data:row}=await supabase.rpc("get_public_event_website",{p_slug:slug}).maybeSingle();
 const data=row as {slug:string;content:PublicContent;published_at:string}|null;
 const content=data?.content;
 if(!content)return {title:"Invitation unavailable",robots:{index:false,follow:false}};
 return {title:content.siteTitle,description:content.welcomeMessage.slice(0,155),robots:{index:false,follow:false}};
}
export default async function PublicEventWebsite({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))notFound();
 const supabase=await createClient();
 const {data:row,error}=await supabase.rpc("get_public_event_website",{p_slug:slug}).maybeSingle();
 const data=row as {slug:string;content:PublicContent;published_at:string}|null;
 if(error||!data?.content)notFound();
 const c=data.content;
 const date=c.eventDate?new Intl.DateTimeFormat("en",{dateStyle:"full",timeZone:c.timezone||"Asia/Manila"}).format(new Date(c.eventDate+"T12:00:00")):null;
 const mediaParts=c.coverImagePath?.split("/")??[];
 const validPublicMediaPath=mediaParts.length===3
  && /^[0-9a-f-]{36}$/i.test(mediaParts[0])
  && /^[0-9a-f-]{36}$/i.test(mediaParts[1])
  && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(mediaParts[2]);
 const coverImageUrl=validPublicMediaPath
  ? supabase.storage.from("evendia-public-event-media").getPublicUrl(c.coverImagePath as string).data.publicUrl
  : null;
 return <main className={"public-event-site public-template-"+c.template}>
  <div className="public-event-frame">
   {coverImageUrl?<img className="public-event-cover" src={coverImageUrl} alt={c.siteTitle+" event cover"}/>:null}
   <span className="public-event-ornament">✳</span><div className="public-event-eyebrow">YOU ARE INVITED</div>
   <h1>{c.headline}</h1><div className="public-event-hosts">{c.hostNames??c.siteTitle}</div><div className="public-event-divider"/>
   {date?<p className="public-event-date">{date}</p>:null}{c.venue?<p className="public-event-venue">{c.venue}</p>:null}
   <p className="public-event-welcome">{c.welcomeMessage}</p><span className="public-event-footer">MADE WITH EVENDIA</span>
   <PublicEventSafetyReport slug={slug} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY??""} supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL??""} publishableKey={process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??""}/>
  </div>
 </main>;
}
