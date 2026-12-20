import Link from "next/link";
import {notFound} from "next/navigation";
import {getCurrentEvent,getCurrentUserId} from "@/lib/supabase/data";
import {loadAllRows} from "@/lib/supabase/pagination";
import {formatEventDate} from "@/lib/supabase/types";
import {EventTimelineManager,type ScheduleItemRecord,type ScheduleAuditRecord,type ScheduleAssignee,type LinkedPlanningTask} from "./timeline-manager";
import "./timeline.css";

const editableRoles=["owner","admin","planner","editor"];
export default async function EventTimelinePage({params,searchParams}:{params:Promise<{eventId:string}>;searchParams:Promise<{view?:string}>}){
 const {eventId}=await params;
 const {view}=await searchParams;
 const event=await getCurrentEvent(eventId);
 if(!event||event.archived_at)notFound();
 const context=await getCurrentUserId();
 if(!context)notFound();
 const {data:membership,error:membershipError}=await context.supabase.from("workspace_members").select("role")
  .eq("workspace_id",event.workspace_id).eq("user_id",context.userId).maybeSingle();
 if(membershipError||!membership)notFound();
 const canManage=editableRoles.includes(membership.role);

 const [activeResult,archivedResult]=await Promise.all([
  loadAllRows(async(from,to)=>await context.supabase.from("event_schedule_items")
   .select("id,workspace_id,event_id,schedule_date,starts_at,ends_at,title,details,category,status,location,assigned_to,linked_task_id,is_key_moment,sort_order,completed_at,created_at,updated_at,archived_at")
   .eq("workspace_id",event.workspace_id).eq("event_id",event.id).is("archived_at",null)
   .order("schedule_date").order("starts_at").order("sort_order").order("created_at").range(from,to)),
  loadAllRows(async(from,to)=>await context.supabase.from("event_schedule_items")
   .select("id,workspace_id,event_id,schedule_date,starts_at,ends_at,title,details,category,status,location,assigned_to,linked_task_id,is_key_moment,sort_order,completed_at,created_at,updated_at,archived_at")
   .eq("workspace_id",event.workspace_id).eq("event_id",event.id).not("archived_at","is",null)
   .order("schedule_date",{ascending:false}).order("starts_at",{ascending:false}).range(from,to)),
 ]);
 const [assigneesResult,tasksResult]=canManage?await Promise.all([
  context.supabase.rpc("list_event_planning_assignees",{p_event_id:event.id}),
  loadAllRows(async(from,to)=>await context.supabase.from("event_planning_tasks")
   .select("id,title,status,due_date").eq("workspace_id",event.workspace_id).eq("event_id",event.id)
   .is("archived_at",null).order("due_date",{ascending:true,nullsFirst:false}).order("title").range(from,to)),
 ]):[{data:[],error:null},{data:[],error:null}];
 const auditResult=canManage?await context.supabase.from("event_schedule_item_audit")
  .select("id,schedule_item_id,actor_id,action,changed_fields,created_at")
  .eq("workspace_id",event.workspace_id).eq("event_id",event.id)
  .order("created_at",{ascending:false}).limit(30)
  :{data:[],error:null};
 const loadError=Boolean(activeResult.error||archivedResult.error||assigneesResult.error||tasksResult.error||auditResult.error);
 const initialDate=event.event_date??new Date().toISOString().slice(0,10);

 return <div className="dash-page timeline-page">
  <div className="back-row"><Link href={"/dashboard/events/"+encodeURIComponent(event.id)}>← Back to {event.title}</Link><span>EVENT TIMELINE</span></div>
  <div className="timeline-heading">
   <div><div className="dash-eyebrow">EVENT PLANNING WORKSPACE · {formatEventDate(event.event_date)}</div>
    <h1>Every moment, <em>in order.</em></h1>
    <p>Build a time-based plan for the event day, coordinate the people responsible, and keep the team aligned. Times are shown in {event.timezone}.</p>
   </div>
   <div className="timeline-heading-actions"><Link className={"dash-outline-button"+(view==="archived"?"":" active")} href="?view=active">Run of show</Link><Link className={"dash-outline-button"+(view==="archived"?" active":"")} href="?view=archived">Archived</Link></div>
  </div>
  {loadError?<div className="timeline-load-error" role="alert">Some timeline information could not be loaded. Refresh the page; if the issue continues, check your event access.</div>:null}
  <EventTimelineManager
   eventId={event.id}
   eventTitle={event.title}
   eventDate={initialDate}
   timezone={event.timezone}
   canManage={canManage}
   view={view==="archived"?"archived":"active"}
   items={(activeResult.data??[]) as ScheduleItemRecord[]}
   archivedItems={(archivedResult.data??[]) as ScheduleItemRecord[]}
   assignees={(assigneesResult.data??[]) as ScheduleAssignee[]}
   tasks={(tasksResult.data??[]) as LinkedPlanningTask[]}
   audit={(auditResult.data??[]) as ScheduleAuditRecord[]}
  />
 </div>;
}
