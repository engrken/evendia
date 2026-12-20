import Link from "next/link";
import {notFound} from "next/navigation";
import {getCurrentEvent,getCurrentUserId} from "@/lib/supabase/data";
import {loadAllRows} from "@/lib/supabase/pagination";
import {formatEventDate} from "@/lib/supabase/types";
import {EventChecklistManager,type PlanningTaskRecord,type PlanningTaskAuditRecord,type PlanningAssignee} from "./checklist-manager";
import "./checklist.css";
const editableRoles=["owner","admin","planner","editor"];
export default async function EventChecklistPage({params,searchParams}:{params:Promise<{eventId:string}>;searchParams:Promise<{view?:string}>}){
 const {eventId}=await params;const {view}=await searchParams;
 const event=await getCurrentEvent(eventId);if(!event||event.archived_at)notFound();
 const context=await getCurrentUserId();if(!context)notFound();
 const {data:membership,error:membershipError}=await context.supabase.from("workspace_members").select("role")
  .eq("workspace_id",event.workspace_id).eq("user_id",context.userId).maybeSingle();
 if(membershipError||!membership)notFound();
 const canManage=editableRoles.includes(membership.role);
 const [activeResult,archivedResult]=await Promise.all([
  loadAllRows(async(from,to)=>await context.supabase.from("event_planning_tasks")
   .select("id,workspace_id,event_id,title,description,category,priority,status,due_date,assigned_to,sort_order,completed_at,created_at,updated_at,archived_at")
   .eq("workspace_id",event.workspace_id).eq("event_id",event.id).is("archived_at",null)
   .order("sort_order").order("due_date",{ascending:true,nullsFirst:false}).order("created_at").range(from,to)),
  loadAllRows(async(from,to)=>await context.supabase.from("event_planning_tasks")
   .select("id,workspace_id,event_id,title,description,category,priority,status,due_date,assigned_to,sort_order,completed_at,created_at,updated_at,archived_at")
   .eq("workspace_id",event.workspace_id).eq("event_id",event.id).not("archived_at","is",null)
   .order("archived_at",{ascending:false}).range(from,to)),
 ]);
 const assigneesResult=canManage
  ? await context.supabase.rpc("list_event_planning_assignees",{p_event_id:event.id})
  : {data:[],error:null};
 const auditResult=canManage?await context.supabase.from("event_planning_task_audit")
  .select("id,task_id,actor_id,action,changed_fields,created_at")
  .eq("workspace_id",event.workspace_id).eq("event_id",event.id).order("created_at",{ascending:false}).limit(30)
  :{data:[],error:null};
 const loadError=Boolean(activeResult.error||archivedResult.error||assigneesResult.error||auditResult.error);
 return <div className="dash-page checklist-page">
  <div className="back-row"><Link href={"/dashboard/events/"+encodeURIComponent(event.id)}>← Back to {event.title}</Link><span>EVENT PLANNING</span></div>
  <div className="checklist-heading"><div><div className="dash-eyebrow">EVENT PLANNING WORKSPACE · {formatEventDate(event.event_date)}</div>
   <h1>Make every detail <em>count.</em></h1><p>Coordinate the small decisions and important deadlines behind {event.title}. Tasks are private to this event's workspace.</p></div>
   <div className="checklist-heading-actions"><Link className={"dash-outline-button"+(view==="archived"?"":" active")} href="?view=active">Active tasks</Link><Link className={"dash-outline-button"+(view==="archived"?" active":"")} href="?view=archived">Archived</Link></div>
  </div>
  {loadError?<div className="checklist-load-error" role="alert">Some checklist information could not be loaded. Refresh the page; if the issue continues, check your event access.</div>:null}
  <EventChecklistManager eventId={event.id} eventTitle={event.title} currentUserId={context.userId} canManage={canManage}
   view={view==="archived"?"archived":"active"} tasks={(activeResult.data??[]) as PlanningTaskRecord[]}
   archivedTasks={(archivedResult.data??[]) as PlanningTaskRecord[]} assignees={(assigneesResult.data??[]) as PlanningAssignee[]}
   audit={(auditResult.data??[]) as PlanningTaskAuditRecord[]}/>
 </div>;
}
