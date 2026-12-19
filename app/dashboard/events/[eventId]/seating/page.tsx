import { notFound } from "next/navigation";
import { getCurrentEvent, getCurrentUserId } from "@/lib/supabase/data";
import { EventSeatingPlanner } from "./seating-planner";
import { loadAllRows } from "@/lib/supabase/pagination";

const editableRoles=["owner","admin","planner","editor"];

export default async function EventSeatingPage({params}:{params:Promise<{eventId:string}>}) {
  const {eventId}=await params;
  const event=await getCurrentEvent(eventId);
  if(!event||event.archived_at)notFound();
  const context=await getCurrentUserId();
  if(!context)notFound();
  const {data:membership,error:membershipError}=await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id",event.workspace_id).eq("user_id",context.userId).maybeSingle();
  if(membershipError||!membership||!editableRoles.includes(membership.role))notFound();

  const [chartsResult,tablesResult,guestsResult,householdsResult,rsvpsResult,assignmentsResult,versionsResult]=await Promise.all([
    loadAllRows(async(from,to)=>await context.supabase.from("event_seating_charts").select("id,name,width_m,height_m").eq("event_id",eventId).order("created_at").order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_seating_tables").select("id,chart_id,name,shape,capacity,position_x,position_y").eq("event_id",eventId).order("created_at").order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_guests").select("id,first_name,last_name,guest_type,plus_one_allowed,household_id").eq("event_id",eventId).is("archived_at",null).order("first_name").order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_households").select("id,name").eq("event_id",eventId).is("archived_at",null).order("name").order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_guest_rsvps").select("guest_id,response,plus_one_attending").eq("event_id",eventId).order("guest_id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_seating_assignments").select("id,guest_id,table_id,seat_number").eq("event_id",eventId).order("created_at").order("id").range(from,to)),
    loadAllRows(async(from,to)=>await context.supabase.from("event_seating_versions").select("id,name,created_at,chart_count,table_count,assignment_count,snapshot").eq("event_id",eventId).order("created_at",{ascending:false}).order("id").range(from,to)),
  ]);
  const loadError=Boolean(chartsResult.error||tablesResult.error||guestsResult.error||householdsResult.error||rsvpsResult.error||assignmentsResult.error||versionsResult.error);
  return <>
    <EventSeatingPlanner
      event={{id:event.id,title:event.title,event_date:event.event_date,venue:event.venue}}
      charts={(chartsResult.data??[]) as {id:string;name:string;width_m:number;height_m:number}[]}
      tables={(tablesResult.data??[]) as {id:string;chart_id:string;name:string;shape:"round"|"square"|"rectangle"|"oval"|"banquet"|"u_shape"|"head_table"|"sweetheart";capacity:number;position_x:number;position_y:number}[]}
      guests={(guestsResult.data??[]) as {id:string;first_name:string;last_name:string;guest_type:string;plus_one_allowed:boolean;household_id:string|null}[]}
      households={(householdsResult.data??[]) as {id:string;name:string}[]}
      rsvps={(rsvpsResult.data??[]) as {guest_id:string;response:"attending"|"declined"|"undecided";plus_one_attending:boolean}[]}
      assignments={(assignmentsResult.data??[]) as {id:string;guest_id:string;table_id:string;seat_number:number|null}[]}
      versions={(versionsResult.data??[]) as import("@/app/dashboard/actions").SeatingVersionRecord[]}
      loadError={loadError}
    />
  </>;
}
