import Link from "next/link";
import {notFound} from "next/navigation";
import {getCurrentEvent,getCurrentUserId} from "@/lib/supabase/data";
import {eventKindLabel,formatEventDate} from "@/lib/supabase/types";
import {EventEditForm} from "./event-edit-form";
import {EventLifecycleForm} from "../event-lifecycle-form";

export default async function EventWorkspacePage({params}:{params:Promise<{eventId:string}>}){
 const {eventId}=await params,event=await getCurrentEvent(eventId);
 if(!event)notFound();
 const context=await getCurrentUserId();
 const {data:membership}=context?await context.supabase.from("workspace_members").select("role").eq("workspace_id",event.workspace_id).eq("user_id",context.userId).maybeSingle():{data:null};
 const canManageClients=membership?.role==="owner"||membership?.role==="admin";
 const peopleUrl="/dashboard/events/"+encodeURIComponent(event.id)+"/people";
 const modules=[
  {title:"Run of show",description:"Build a chronological event-day timeline, assign responsible teammates, link checklist tasks, and print the schedule.",href:"/dashboard/events/"+encodeURIComponent(event.id)+"/timeline",icon:"◷",label:"Open event timeline"},
  {title:"Planning checklist",description:"Create tasks, set deadlines, assign workspace teammates, and retain an auditable change history.",href:"/dashboard/events/"+encodeURIComponent(event.id)+"/checklist",icon:"✓",label:"Open event checklist"},
  {title:"Guest list",description:"Manage private cloud guest records, household groups, CSV imports, and change history.",href:peopleUrl+"?tab=guests",icon:"♡",label:"Manage guests"},
  {title:"Invitations",description:"Create secure guest-specific links, track RSVP responses, and export your response register. Share links manually while email is being configured.",href:peopleUrl+"?tab=invitations",icon:"✉",label:"Manage invitations"},
  ...(canManageClients?[{title:"Client access",description:"Invite a client to view only this event's brief. Create, rotate, and revoke private links.",href:"/dashboard/events/"+encodeURIComponent(event.id)+"/clients",icon:"♧",label:"Manage client access"}]:[]),
  {title:"Seating planner",description:"Create rooms, tables, and event-specific guest assignments saved to your workspace.",href:"/dashboard/events/"+encodeURIComponent(event.id)+"/seating",icon:"▦",label:"Open seating planner"},
  {title:"Games & activities",description:"Explore the planned Evendia and GatherPlay event-day experience.",href:"/dashboard/games",icon:"✦",label:"Explore preview"},
 ];
 const statusLabel=event.archived_at?"ARCHIVED":event.status==="published"?"PUBLISHED":event.status.toUpperCase();
 return <div className="dash-page event-workspace-page">
  <div className="back-row"><Link href={event.archived_at?"/dashboard/events?view=archived":"/dashboard/events"}>← Back to my events</Link><div className="event-workspace-actions"><span>PRIVATE EVENT WORKSPACE</span><a className="dash-outline-button event-export-link" href={"/dashboard/events/"+encodeURIComponent(event.id)+"/export"} download>Download event backup (.zip) ↓</a></div></div>
  <section className="event-workspace-hero">
   <div className={"event-workspace-art art-"+event.kind}><span>{event.kind==="wedding"?"♡":event.kind==="birthday"?"✳":event.kind==="conference"?"✦":"◇"}</span><small>{eventKindLabel(event.kind).toUpperCase()}</small></div>
   <div className="event-workspace-intro"><div className="event-workspace-kicker"><span>YOUR CELEBRATION</span><b>{statusLabel}</b></div><h1>{event.title}</h1><p>{formatEventDate(event.event_date)} <span>·</span> {event.venue||"Venue to be decided"}</p>
    {event.archived_at?<section className="event-archive-state"><strong>This event is archived.</strong><p>Its event details remain saved privately. Guest and planning modules are paused here until you restore it.</p><EventLifecycleForm eventId={event.id} archived/></section>:<>
     <details className="event-edit-details"><summary className="dash-outline-button">Edit event details</summary><EventEditForm event={event}/></details>
     <Link className="dash-outline-button" href={"/dashboard/events/"+encodeURIComponent(event.id)+"/website"}>✳ Build event website →</Link>
     <details className="event-archive-details"><summary>Archive this event</summary><p>Archiving removes this event from your active overview. Nothing is deleted, and you can restore it at any time.</p><EventLifecycleForm eventId={event.id}/></details>
    </>}
   </div>
  </section>
  {!event.archived_at?<><div className="event-workspace-section-heading"><div><span className="dash-eyebrow">YOUR EVENT, ONE HOME</span><h2>Planning workspace</h2><p>Event, guest, invitation, RSVP, and seating records are saved to this event's private workspace. Invitation links are shared manually while email delivery is being configured.</p></div></div>
   <div className="event-workspace-module-grid">{modules.map(item=><article className="event-workspace-module" key={item.title}><span className="event-workspace-module-icon">{item.icon}</span><div><h3>{item.title}</h3><p>{item.description}</p><Link href={item.href}>{item.label} →</Link></div></article>)}</div>
   <div className="event-workspace-privacy"><strong>Private by default</strong><p>Guest details, invitations, RSVP records, and seating assignments are protected by event- and workspace-scoped database policies. A guest-specific bearer invitation exposes only that invited guest's permitted event details and RSVP; share each link privately.</p><p>Client access is separate from guest invitations and reveals only the event brief to explicitly assigned client accounts.</p><p>The ZIP backup includes private event records and the current website cover image files. Treat it as confidential. It is an event-level portability package, not a full project backup or automatic restore.</p></div>
  </>:<div className="event-archive-paused"><strong>Workspace modules are paused for archived events.</strong><p>Restore this event to continue planning. Your stored event record is unchanged.</p></div>}
 </div>;
}
