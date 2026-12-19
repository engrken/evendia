import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type PublicContent={template:string;siteTitle:string;headline:string;hostNames:string|null;welcomeMessage:string;eventKind:string;eventDate:string|null;venue:string|null;timezone:string};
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
 return <main className={"public-event-site public-template-"+c.template}>
  <div className="public-event-frame"><span className="public-event-ornament">✳</span><div className="public-event-eyebrow">YOU ARE INVITED</div>
   <h1>{c.headline}</h1><div className="public-event-hosts">{c.hostNames??c.siteTitle}</div><div className="public-event-divider"/>
   {date?<p className="public-event-date">{date}</p>:null}{c.venue?<p className="public-event-venue">{c.venue}</p>:null}
   <p className="public-event-welcome">{c.welcomeMessage}</p><span className="public-event-footer">MADE WITH EVENDIA</span>
  </div>
 </main>;
}
