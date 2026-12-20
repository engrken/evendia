"use server";

import {revalidatePath} from "next/cache";
import {getCurrentEvent,getCurrentUserId} from "@/lib/supabase/data";

export type ScheduleActionState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const roles=["owner","admin","planner","editor"];
const categories=["preparation","ceremony","reception","meal","speech","entertainment","photography","transport","other"];
const statuses=["planned","confirmed","completed","skipped"];

async function editableEvent(eventId:string){
 if(!uuid.test(eventId))return null;
 const context=await getCurrentUserId();
 if(!context)return null;
 const event=await getCurrentEvent(eventId);
 if(!event||event.archived_at)return null;
 const {data:membership,error}=await context.supabase.from("workspace_members").select("role")
  .eq("workspace_id",event.workspace_id).eq("user_id",context.userId).maybeSingle();
 if(error||!membership||!roles.includes(membership.role))return null;
 return {...context,event};
}
function validDate(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+"T12:00:00Z");
 return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function validTime(value:string){
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))return false;
 return true;
}
function validateFields(formData:FormData){
 const title=String(formData.get("title")??"").trim();
 const details=String(formData.get("details")??"").trim();
 const scheduleDate=String(formData.get("scheduleDate")??"").trim();
 const startTime=String(formData.get("startTime")??"").trim();
 const endTime=String(formData.get("endTime")??"").trim();
 const category=String(formData.get("category")??"other");
 const location=String(formData.get("location")??"").trim();
 const assignedTo=String(formData.get("assignedTo")??"").trim();
 const linkedTaskId=String(formData.get("linkedTaskId")??"").trim();

 if(title.length<2||title.length>160)return {error:"Activity name must be between 2 and 160 characters."} as const;
 if(details.length>2000||location.length>160)return {error:"Notes or location exceed the allowed length."} as const;
 if(!validDate(scheduleDate)||!validTime(startTime))return {error:"Choose a valid event date and start time."} as const;
 if(endTime&&(!validTime(endTime)||endTime<=startTime))return {error:"The end time must be later than the start time on the same day."} as const;
 if(!categories.includes(category))return {error:"Choose a valid activity category."} as const;
 if(assignedTo&&!uuid.test(assignedTo))return {error:"Choose a valid workspace teammate."} as const;
 if(linkedTaskId&&!uuid.test(linkedTaskId))return {error:"Choose a valid checklist task."} as const;

 return {value:{
  title,details,schedule_date:scheduleDate,starts_at:startTime+":00",ends_at:endTime?endTime+":00":null,
  category,location,assigned_to:assignedTo||null,linked_task_id:linkedTaskId||null,
  is_key_moment:formData.get("keyMoment")==="on",
 }} as const;
}
function refreshEvent(eventId:string){
 const base="/dashboard/events/"+encodeURIComponent(eventId);
 revalidatePath("/dashboard");
 revalidatePath(base);
 revalidatePath(base+"/timeline");
}
export async function createScheduleItemAction(eventId:string,_previous:ScheduleActionState,formData:FormData):Promise<ScheduleActionState>{
 const access=await editableEvent(eventId);
 if(!access)return {error:"You do not have permission to edit this event run-of-show."};
 const parsed=validateFields(formData);
 if("error" in parsed)return {error:parsed.error};
 const {data,error}=await access.supabase.from("event_schedule_items").insert({
  workspace_id:access.event.workspace_id,event_id:access.event.id,...parsed.value,
 }).select("id").single();
 if(error||!data)return {error:"We couldn't save this run-of-show item. Check the assignee and linked task, then try again."};
 refreshEvent(eventId);
 return {message:"Run-of-show item added."};
}
export async function updateScheduleItemAction(eventId:string,itemId:string,_previous:ScheduleActionState,formData:FormData):Promise<ScheduleActionState>{
 const access=await editableEvent(eventId);
 if(!access||!uuid.test(itemId))return {error:"You do not have permission to edit this schedule item."};
 const parsed=validateFields(formData);
 if("error" in parsed)return {error:parsed.error};
 const {data,error}=await access.supabase.from("event_schedule_items").update(parsed.value)
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",itemId)
  .is("archived_at",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't update the schedule item. It may have changed or been archived."};
 refreshEvent(eventId);
 return {message:"Schedule item updated."};
}
export async function updateScheduleItemStatusAction(eventId:string,itemId:string,status:string,_previous:ScheduleActionState,_formData:FormData):Promise<ScheduleActionState>{
 const access=await editableEvent(eventId);
 if(!access||!uuid.test(itemId)||!statuses.includes(status))return {error:"You do not have permission to update this schedule status."};
 const {data,error}=await access.supabase.from("event_schedule_items").update({status})
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",itemId)
  .is("archived_at",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't update the schedule status. Refresh and try again."};
 refreshEvent(eventId);
 return {message:"Run-of-show status updated."};
}
export async function archiveScheduleItemAction(eventId:string,itemId:string,_previous:ScheduleActionState,_formData:FormData):Promise<ScheduleActionState>{
 const access=await editableEvent(eventId);
 if(!access||!uuid.test(itemId))return {error:"You do not have permission to archive this schedule item."};
 const {data,error}=await access.supabase.from("event_schedule_items").update({archived_at:new Date().toISOString()})
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",itemId)
  .is("archived_at",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't archive this schedule item. Refresh and try again."};
 refreshEvent(eventId);
 return {message:"Schedule item archived. Its history is retained."};
}
export async function restoreScheduleItemAction(eventId:string,itemId:string,_previous:ScheduleActionState,_formData:FormData):Promise<ScheduleActionState>{
 const access=await editableEvent(eventId);
 if(!access||!uuid.test(itemId))return {error:"You do not have permission to restore this schedule item."};
 const {data,error}=await access.supabase.from("event_schedule_items").update({archived_at:null,archived_by:null})
  .eq("workspace_id",access.event.workspace_id).eq("event_id",access.event.id).eq("id",itemId)
  .not("archived_at","is",null).select("id").maybeSingle();
 if(error||!data)return {error:"We couldn't restore this schedule item. Refresh and try again."};
 refreshEvent(eventId);
 return {message:"Schedule item restored."};
}
