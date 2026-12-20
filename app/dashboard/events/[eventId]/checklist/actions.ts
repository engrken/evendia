"use server";
import {revalidatePath} from "next/cache";
import {getCurrentEvent,getCurrentUserId} from "@/lib/supabase/data";
export type PlanningTaskActionState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const roles=["owner","admin","planner","editor"];
const categories=["venue","catering","attire","guest","ceremony","reception","travel","vendor","other"];
const priorities=["low","normal","high","urgent"];
const statuses=["todo","in_progress","done","blocked"];
async function editableEvent(eventId:string){
 if(!uuid.test(eventId))return null;
 const context=await getCurrentUserId();if(!context)return null;
 const event=await getCurrentEvent(eventId);if(!event||event.archived_at)return null;
 const {data:membership,error}=await context.supabase.from("workspace_members").select("role")
  .eq("workspace_id",event.workspace_id).eq("user_id",context.userId).maybeSingle();
 if(error||!membership||!roles.includes(membership.role))return null;
 return {...context,event};
}
function validDate(value:string){
 if(!value)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+"T12:00:00Z");return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function refreshEvent(eventId:string){
 const base="/dashboard/events/"+encodeURIComponent(eventId);
 revalidatePath("/dashboard");revalidatePath(base);revalidatePath(base+"/checklist");
}
export async function createPlanningTaskAction(eventId:string,_previous:PlanningTaskActionState,formData:FormData):Promise<PlanningTaskActionState>{
 const access=await editableEvent(eventId);if(!access)return {error:"You do not have permission to manage this event checklist."};
 const title=String(formData.get("title")??"").trim(),description=String(formData.get("description")??"").trim();
 const category=String(formData.get("category")??"other"),priority=String(formData.get("priority")??"normal");
 const dueDate=String(formData.get("dueDate")??"").trim(),assignedTo=String(formData.get("assignedTo")??"").trim();
 if(title.length<2||title.length>160)return {error:"Task title must be between 2 and 160 characters."};
 if(description.length>1000)return {error:"Task notes must be 1,000 characters or fewer."};
 if(!categories.includes(category)||!priorities.includes(priority))return {error:"Choose a valid task category and priority."};
 if(!validDate(dueDate))return {error:"Choose a valid due date."};
 if(assignedTo&&!uuid.test(assignedTo))return {error:"Choose a valid workspace member."};
 const {data,error}=await access.supabase.from("event_planning_tasks").insert({
  workspace_id:access.event.workspace_id,event_id:access.event.id,title,description,category,priority,
  due_date:dueDate||null,assigned_to:assignedTo||null,created_by:access.userId,updated_by:access.userId,
 }).select("id").single();
 if(error||!data)return {error:"We couldn't save the task. Confirm the assignee belongs to this workspace and try again."};
 refreshEvent(eventId);return {message:"Planning task added."};
}
export async function updatePlanningTaskAction(eventId:string,taskId:string,_previous:PlanningTaskActionState,formData:FormData):Promise<PlanningTaskActionState>{
 const access=await editableEvent(eventId);if(!access||!uuid.test(taskId))return {error:"You do not have permission to edit this planning task."};
 const title=String(formData.get("title")??"").trim(),description=String(formData.get("description")??"").trim();
 const category=String(formData.get("category")??"other"),priority=String(formData.get("priority")??"normal");
 const dueDate=String(formData.get("dueDate")??"").trim(),assignedTo=String(formData.get("assignedTo")??"").trim();
 if(title.length<2||title.length>160)return {error:"Task title must be between 2 and 160 characters."};
 if(description.length>1000||!categories.includes(category)||!priorities.includes(priority)||!validDate(dueDate))return {error:"Review the task details and try again."};
 if(assignedTo&&!uuid.test(assignedTo))return {error:"Choose a valid workspace member."};
 const {data,error}=await access.supabase.from("event_planning_tasks").update({title,description,category,priority,due_date:dueDate||null,assigned_to:assignedTo||null})
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",taskId).is("archived_at",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't update this task. It may have changed or been archived."};
 refreshEvent(eventId);return {message:"Planning task updated."};
}
export async function updatePlanningTaskStatusAction(eventId:string,taskId:string,status:string,_previous:PlanningTaskActionState,_formData:FormData):Promise<PlanningTaskActionState>{
 const access=await editableEvent(eventId);if(!access||!uuid.test(taskId)||!statuses.includes(status))return {error:"You do not have permission to update this task."};
 const {data,error}=await access.supabase.from("event_planning_tasks").update({status})
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",taskId).is("archived_at",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't update the task status. Refresh and try again."};
 refreshEvent(eventId);return {message:"Task status updated."};
}
export async function archivePlanningTaskAction(eventId:string,taskId:string,_previous:PlanningTaskActionState,_formData:FormData):Promise<PlanningTaskActionState>{
 const access=await editableEvent(eventId);if(!access||!uuid.test(taskId))return {error:"You do not have permission to archive this task."};
 const {data,error}=await access.supabase.from("event_planning_tasks").update({archived_at:new Date().toISOString(),archived_by:access.userId})
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",taskId).is("archived_at",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't archive this task. Refresh and try again."};
 refreshEvent(eventId);return {message:"Task archived. Its change history is retained."};
}
export async function restorePlanningTaskAction(eventId:string,taskId:string,_previous:PlanningTaskActionState,_formData:FormData):Promise<PlanningTaskActionState>{
 const access=await editableEvent(eventId);if(!access||!uuid.test(taskId))return {error:"You do not have permission to restore this task."};
 const {data,error}=await access.supabase.from("event_planning_tasks").update({archived_at:null,archived_by:null})
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",taskId).not("archived_at","is",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't restore this task. Refresh and try again."};
 refreshEvent(eventId);return {message:"Planning task restored."};
}
