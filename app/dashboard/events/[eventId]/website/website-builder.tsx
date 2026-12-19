"use client";
import { useEffect, useState, useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
 saveEventWebsiteAction,publishEventWebsiteAction,unpublishEventWebsiteAction,
 setEventWebsiteCoverImageAction,removeEventWebsiteCoverImageAction
} from "../../../actions";
import type { EventRecord } from "@/lib/supabase/types";

type Website= {
 slug:string;template_key:string;site_title:string;headline:string;host_names:string|null;
 welcome_message:string;show_event_date:boolean;show_venue:boolean;status:string;
 published_slug:string|null;cover_image_path:string|null
};
const templates=[
 {id:"garden",name:"Garden romance",desc:"Soft botanical details and warm greens."},
 {id:"editorial",name:"Modern editorial",desc:"Bold typography and a clean magazine feel."},
 {id:"minimal",name:"Quiet minimal",desc:"Airy spacing and understated elegance."}
];
const bucket="evendia-event-media";
export function WebsiteBuilder({event,website,coverImageUrl,publishedCoverImagePath}:{event:EventRecord;website:Website|null;coverImageUrl:string|null;publishedCoverImagePath:string|null}){
 const router=useRouter();
 const [saveState,saveAction,savePending]=useActionState(saveEventWebsiteAction,{});
 const [publishState,publishFormAction,publishPending]=useActionState(publishEventWebsiteAction,{});
 const [unpublishState,unpublishAction,unpublishPending]=useActionState(unpublishEventWebsiteAction,{});
 const [coverState,coverAction,coverPending]=useActionState(setEventWebsiteCoverImageAction,{});
 const [removeCoverState,removeCoverAction,removeCoverPending]=useActionState(removeEventWebsiteCoverImageAction,{});
 const [template,setTemplate]=useState(website?.template_key??"garden");
 const [siteTitle,setSiteTitle]=useState(website?.site_title??event.title);
 const [headline,setHeadline]=useState(website?.headline??"A day to remember");
 const [hostNames,setHostNames]=useState(website?.host_names??"");
 const [welcomeMessage,setWelcomeMessage]=useState(website?.welcome_message??"We are so happy to celebrate this special day with you. Thank you for being part of our story.");
 const [showDate,setShowDate]=useState(website?.show_event_date??true);
 const [showVenue,setShowVenue]=useState(website?.show_venue??false);
 const [publishCoverImage,setPublishCoverImage]=useState(Boolean(publishedCoverImagePath));
 const [uploadError,setUploadError]=useState("");
 const [localCoverUrl,setLocalCoverUrl]=useState<string|null>(null);
 const [isUploading,setIsUploading]=useState(false);
 const [isPending,startTransition]=useTransition();
 const slugDefault=website?.slug??event.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"").slice(0,40)+"-"+event.id.slice(0,5);

 useEffect(()=>{
  if(coverState.message){router.refresh();}
 },[coverState.message,router]);
 useEffect(()=>{
  if(removeCoverState.message){setLocalCoverUrl(null);router.refresh();}
 },[removeCoverState.message,router]);
 useEffect(()=>setPublishCoverImage(Boolean(publishedCoverImagePath)),[publishedCoverImagePath]);
 useEffect(()=>()=>{if(localCoverUrl)URL.revokeObjectURL(localCoverUrl);},[localCoverUrl]);

 async function uploadCover(file:File|null){
  setUploadError("");
  if(!file)return;
  const allowed=["image/jpeg","image/png","image/webp"];
  if(!allowed.includes(file.type)){setUploadError("Choose a JPG, PNG, or WebP image.");return;}
  if(file.size>5*1024*1024){setUploadError("The cover image must be 5 MB or smaller.");return;}
  setIsUploading(true);
  const extension=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
  const path=event.workspace_id+"/"+event.id+"/"+crypto.randomUUID()+"."+extension;
  const supabase=createClient();
  const {error}=await supabase.storage.from(bucket).upload(path,file,{
   cacheControl:"3600",contentType:file.type,upsert:false
  });
  setIsUploading(false);
  if(error){setUploadError("Image upload failed. Check your workspace access and try again.");return;}
  if(localCoverUrl)URL.revokeObjectURL(localCoverUrl);
  setLocalCoverUrl(URL.createObjectURL(file));
  const formData=new FormData();
  formData.set("eventId",event.id);
  formData.set("path",path);
  startTransition(()=>coverAction(formData));
 }
 const imageUrl=localCoverUrl??coverImageUrl;
 return <div className="website-builder-layout">
  <form className="website-editor" action={saveAction} id="website-editor-form">
   <input type="hidden" name="eventId" value={event.id}/>
   <h2>1. Choose your design</h2>
   <div className="website-template-grid">{templates.map(t=><label className="website-template" key={t.id}>
    <input type="radio" name="template" value={t.id} checked={template===t.id} onChange={()=>setTemplate(t.id)}/>
    <span className={"website-template-art template-"+t.id}>✳</span><b>{t.name}</b><small>{t.desc}</small>
   </label>)}</div>
   <h2>2. Your event page</h2>
   <label>Public page address</label><div className="website-slug-input"><span>evendia.vercel.app/e/</span><input name="slug" defaultValue={slugDefault} minLength={3} maxLength={55} pattern="[a-z0-9]+(-[a-z0-9]+)*" required/></div>
   <label>Website title</label><input name="siteTitle" value={siteTitle} onChange={e=>setSiteTitle(e.target.value)} maxLength={120} required/>
   <label>Main headline</label><input name="headline" value={headline} onChange={e=>setHeadline(e.target.value)} maxLength={160} required/>
   <label>Host names <small>(optional)</small></label><input name="hostNames" value={hostNames} onChange={e=>setHostNames(e.target.value)} maxLength={140} placeholder="e.g. Emma & Liam"/>
   <label>Welcome message</label><textarea name="welcomeMessage" value={welcomeMessage} onChange={e=>setWelcomeMessage(e.target.value)} rows={5} maxLength={1800}/>
   <label className="website-check"><input type="checkbox" name="showDate" checked={showDate} onChange={e=>setShowDate(e.target.checked)}/> Show event date on the public page</label>
   <label className="website-check"><input type="checkbox" name="showVenue" checked={showVenue} onChange={e=>setShowVenue(e.target.checked)}/> Show venue on the public page</label>
   <h2>3. Private cover image</h2>
   <div className="website-cover-upload">
    <label htmlFor="website-cover-file">Upload a cover image</label>
    <input id="website-cover-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={isUploading||coverPending||isPending} onChange={e=>void uploadCover(e.target.files?.[0]??null)}/>
    <small>JPG, PNG, or WebP · Up to 5 MB. Uploads stay private to workspace members unless you separately approve public publishing below.</small>
    <label className="website-check website-public-media-consent">
     <input type="checkbox" name="publishCoverImage" checked={publishCoverImage} onChange={e=>setPublishCoverImage(e.target.checked)}/>
     Publish this cover image on the public event page
    </label>
    <small>When enabled, Evendia copies the selected image into a public bucket. Anyone with its public URL can view it. Unpublishing the website or publishing again with this option turned off removes the public copy.</small>
    {uploadError?<p className="form-error" role="alert">{uploadError}</p>:null}
    {coverState.error?<p className="form-error" role="alert">{coverState.error}</p>:null}
    {coverState.message?<p className="event-workspace-message" role="status">{coverState.message}</p>:null}
    {imageUrl?<div className="website-cover-current" style={{backgroundImage:"url("+JSON.stringify(imageUrl)+")"}} aria-label="Private cover image preview"/>:null}
    {website?.cover_image_path?<button type="submit" formAction={removeCoverAction} disabled={removeCoverPending||isUploading||coverPending||isPending}>Remove cover image</button>:null}
   </div>
   {saveState.error?<p className="form-error" role="alert">{saveState.error}</p>:null}
   {saveState.message?<p className="event-workspace-message" role="status">{saveState.message}</p>:null}
   <button className="dash-outline-button" type="submit" disabled={savePending||isUploading||coverPending||isPending}>{savePending?"Saving…":"Save draft"}</button>
  </form>
  <aside className="website-preview-panel">
   <div className="website-preview-heading"><span>LIVE PREVIEW</span><span>PRIVATE UNTIL PUBLISHED</span></div>
   <div className={"website-preview template-preview-"+template}>
    {imageUrl?<div className="website-preview-cover" style={{backgroundImage:"url("+JSON.stringify(imageUrl)+")"}}/>:<div className="website-preview-mark">✳</div>}
    <small>YOU ARE INVITED</small><h2>{headline}</h2><p>{hostNames||siteTitle}</p><div className="website-preview-rule"/>
    {showDate&&event.event_date?<span>{new Intl.DateTimeFormat("en",{dateStyle:"full"}).format(new Date(event.event_date+"T12:00:00"))}</span>:null}
    {showVenue&&event.venue?<p>{event.venue}</p>:null}
    <p>{welcomeMessage}</p>
   </div>
   <p className="website-preview-note">This preview updates as you edit. Save draft to keep your changes. The cover image appears publicly only when you select the separate public-image consent option before publishing.</p>
   <button className="dash-button" type="submit" form="website-editor-form" formAction={publishFormAction} disabled={publishPending||isUploading||coverPending||isPending}>{publishPending?"Publishing…":"Publish website →"}</button>
   {publishState.error?<p className="form-error" role="alert">{publishState.error}</p>:null}
   {publishState.message?<p className="event-workspace-message" role="status">{publishState.message}</p>:null}
   {website?.status==="published"&&website.published_slug?<><a className="website-public-link" href={"/e/"+website.published_slug} target="_blank" rel="noreferrer">Open published website ↗</a><form action={unpublishAction}><input type="hidden" name="eventId" value={event.id}/><input type="hidden" name="slug" value={website.published_slug}/><button type="submit" disabled={unpublishPending}>Unpublish website</button>{unpublishState.error?<p className="form-error">{unpublishState.error}</p>:null}{unpublishState.message?<p>{unpublishState.message}</p>:null}</form></>:null}
  </aside>
 </div>;
}
