"use client";
import { useActionState } from "react";
import { saveEventWebsiteAction,publishEventWebsiteAction,unpublishEventWebsiteAction } from "../../actions";
import type { EventRecord } from "@/lib/supabase/types";

type Website= {slug:string;template_key:string;site_title:string;headline:string;host_names:string|null;welcome_message:string;show_event_date:boolean;show_venue:boolean;status:string;published_slug:string|null};
const templates=[{id:"garden",name:"Garden romance",desc:"Soft botanical details and warm greens."},{id:"editorial",name:"Modern editorial",desc:"Bold typography and a clean magazine feel."},{id:"minimal",name:"Quiet minimal",desc:"Airy spacing and understated elegance."}];
export function WebsiteBuilder({event,website}:{event:EventRecord;website:Website|null}){
 const [saveState,saveAction,savePending]=useActionState(saveEventWebsiteAction,{});
 const [publishState,publishAction,publishPending]=useActionState(publishEventWebsiteAction,{});
 const [unpublishState,unpublishAction,unpublishPending]=useActionState(unpublishEventWebsiteAction,{});
 const slugDefault=website?.slug??event.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"").slice(0,40)+"-"+event.id.slice(0,5);
 return <div className="website-builder-layout">
  <form className="website-editor" action={saveAction}>
   <input type="hidden" name="eventId" value={event.id}/>
   <h2>1. Choose your design</h2>
   <div className="website-template-grid">{templates.map(t=><label className="website-template" key={t.id}><input type="radio" name="template" value={t.id} defaultChecked={(website?.template_key??"garden")===t.id}/><span className={"website-template-art template-"+t.id}>✳</span><b>{t.name}</b><small>{t.desc}</small></label>)}</div>
   <h2>2. Your event page</h2>
   <label>Public page address</label><div className="website-slug-input"><span>evendia.vercel.app/e/</span><input name="slug" defaultValue={slugDefault} minLength={3} maxLength={55} pattern="[a-z0-9]+(-[a-z0-9]+)*" required/></div>
   <label>Website title</label><input name="siteTitle" defaultValue={website?.site_title??event.title} maxLength={120} required/>
   <label>Main headline</label><input name="headline" defaultValue={website?.headline??"A day to remember"} maxLength={160} required/>
   <label>Host names <small>(optional)</small></label><input name="hostNames" defaultValue={website?.host_names??""} maxLength={140} placeholder="e.g. Emma & Liam"/>
   <label>Welcome message</label><textarea name="welcomeMessage" defaultValue={website?.welcome_message??"We are so happy to celebrate this special day with you. Thank you for being part of our story."} rows={5} maxLength={1800}/>
   <label className="website-check"><input type="checkbox" name="showDate" defaultChecked={website?.show_event_date??true}/> Show event date on the public page</label>
   <label className="website-check"><input type="checkbox" name="showVenue" defaultChecked={website?.show_venue??false}/> Show venue on the public page</label>
   {saveState.error?<p className="form-error">{saveState.error}</p>:null}{saveState.message?<p className="event-workspace-message">{saveState.message}</p>:null}
   <button className="dash-outline-button" type="submit" disabled={savePending}>{savePending?"Saving…":"Save draft"}</button>
  </form>
  <aside className="website-preview-panel"><div className="website-preview-heading"><span>LIVE PREVIEW</span><span>PRIVATE UNTIL PUBLISHED</span></div>
   <div className={"website-preview template-preview-"+(website?.template_key??"garden")}><div className="website-preview-mark">✳</div><small>YOU ARE INVITED</small><h2>{website?.headline??"A day to remember"}</h2><p>{website?.host_names??event.title}</p><div className="website-preview-rule"/><span>{event.event_date??"DATE TO BE ANNOUNCED"}</span><p>{website?.welcome_message??"A warm welcome awaits your guests."}</p></div>
   <p className="website-preview-note">Preview uses the saved version of your draft. Saving does not make it public.</p>
   <form action={publishAction}><input type="hidden" name="eventId" value={event.id}/>{/* form fields submitted via the editor are deliberately repeated through form association below */}<button className="dash-button" type="button" onClick={()=>document.getElementById("website-publish-submit")?.click()}>Publish website →</button></form>
   <form action={publishAction} id="website-publish-form" className="website-publish-fields">
    <input type="hidden" name="eventId" value={event.id}/>
    <input type="hidden" name="slug" value={slugDefault}/>
    <input type="hidden" name="template" value={website?.template_key??"garden"}/>
    <input type="hidden" name="siteTitle" value={website?.site_title??event.title}/>
    <input type="hidden" name="headline" value={website?.headline??"A day to remember"}/>
    <input type="hidden" name="hostNames" value={website?.host_names??""}/>
    <input type="hidden" name="welcomeMessage" value={website?.welcome_message??""}/>
    {website?.show_event_date?<input type="hidden" name="showDate" value="on"/>:null}
    {website?.show_venue?<input type="hidden" name="showVenue" value="on"/>:null}
    <button id="website-publish-submit" type="submit" disabled={publishPending}>{publishPending?"Publishing…":"Confirm publish"}</button>
    {publishState.error?<p className="form-error">{publishState.error}</p>:null}{publishState.message?<p>{publishState.message}</p>:null}
   </form>
   {website?.status==="published"&&website.published_slug?<><a className="website-public-link" href={"/e/"+website.published_slug} target="_blank" rel="noreferrer">Open published website ↗</a><form action={unpublishAction}><input type="hidden" name="eventId" value={event.id}/><input type="hidden" name="slug" value={website.published_slug}/><button type="submit" disabled={unpublishPending}>Unpublish website</button>{unpublishState.error?<p className="form-error">{unpublishState.error}</p>:null}{unpublishState.message?<p>{unpublishState.message}</p>:null}</form></>:null}
  </aside>
 </div>;
}
