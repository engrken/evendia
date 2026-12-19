import { getCurrentUserId } from "@/lib/supabase/data";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const exportRoles = ["owner","admin","planner","editor"];

type PageResult = { data: unknown[] | null; error: { message: string } | null };

async function loadAllRows(fetchPage:(from:number,to:number)=>Promise<PageResult>) {
  const rows:unknown[]=[];
  let start=0;
  while(true){
    const {data,error}=await fetchPage(start,start+999);
    if(error)throw new Error(error.message);
    rows.push(...(data??[]));
    if(!data||data.length<1000)break;
    start+=1000;
  }
  return rows;
}

function safeFilename(value:string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-zA-Z0-9]+/g,"-").replace(/(^-|-$)/g,"").slice(0,60).toLowerCase()||"event";
}

export async function GET(_request:Request,{params}:{params:Promise<{eventId:string}>}) {
  const {eventId}=await params;
  if(!uuidPattern.test(eventId))return Response.json({error:"Event not found."},{status:404});

  const context=await getCurrentUserId();
  if(!context)return Response.json({error:"Sign in to export event data."},{status:401});

  const {data:event,error:eventError}=await context.supabase.from("events")
    .select("id,workspace_id,title,kind,event_date,venue,timezone,status,description,created_at,updated_at,archived_at")
    .eq("id",eventId).maybeSingle();
  if(eventError||!event)return Response.json({error:"Event not found."},{status:404});
  const {workspace_id:workspaceId,...exportableEvent}=event;

  const {data:membership,error:membershipError}=await context.supabase.from("workspace_members")
    .select("role").eq("workspace_id",workspaceId).eq("user_id",context.userId).maybeSingle();
  if(membershipError)return Response.json({error:"We couldn't verify your event permissions."},{status:500});
  if(!membership||!exportRoles.includes(membership.role)){
    return Response.json({error:"Your workspace role cannot export private event records."},{status:403});
  }

  try{
    const supabase=context.supabase;
    const [
      households,guests,invitations,rsvps,audit,rsvpAudit,website,charts,tables,assignments,versions
    ]=await Promise.all([
      loadAllRows(async(from,to)=>await supabase.from("event_households")
        .select("id,name,notes,created_at,updated_at,archived_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_guests")
        .select("id,household_id,first_name,last_name,email,phone,guest_type,plus_one_allowed,notes,created_at,updated_at,archived_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_invitations")
        .select("id,guest_id,expires_at,revoked_at,created_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_guest_rsvps")
        .select("guest_id,response,plus_one_attending,responded_at,created_at,updated_at")
        .eq("event_id",eventId).order("responded_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_guest_audit")
        .select("id,entity_type,entity_id,action,changed_fields,created_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_guest_rsvp_audit")
        .select("id,guest_id,invitation_id,previous_invitation_id,action,actor_type,actor_id,previous_response,response,previous_plus_one_attending,plus_one_attending,reason,created_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      (async()=>{
        const {data,error}=await supabase.from("event_websites")
          .select("id,slug,published_slug,template_key,site_title,headline,host_names,welcome_message,show_event_date,show_venue,status,published_content,cover_image_path,published_at,created_at,updated_at")
          .eq("event_id",eventId).maybeSingle();
        if(error)throw new Error(error.message);
        return data;
      })(),
      loadAllRows(async(from,to)=>await supabase.from("event_seating_charts")
        .select("id,name,width_m,height_m,created_at,updated_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_seating_tables")
        .select("id,chart_id,name,shape,capacity,position_x,position_y,created_at,updated_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_seating_assignments")
        .select("id,guest_id,table_id,seat_number,created_at,updated_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
      loadAllRows(async(from,to)=>await supabase.from("event_seating_versions")
        .select("id,name,snapshot,chart_count,table_count,assignment_count,created_at")
        .eq("event_id",eventId).order("created_at").range(from,to)),
    ]);

    const bundle={
      format:"evendia-event-data-export",
      schemaVersion:2,
      generatedAt:new Date().toISOString(),
      event:exportableEvent,
      records:{
        households,
        guests,
        invitations,
        rsvps,
        guestAudit:audit,
        rsvpAudit,
        website,
        seating:{
          rooms:charts,
          tables,
          assignments,
          versions,
        },
      },
      exportScope:{
        includesPrivateGuestContactDetails:true,
        includesArchivedGuestAndHouseholdRecords:true,
        includesInvitationMetadata:true,
        includesRsvpAudit:true,
        includesInvitationTokenHashes:false,
        includesRawInvitationLinks:false,
        includesUploadedMediaFiles:false,
        mediaNote:"Uploaded image files are stored separately in Evendia Storage. This JSON includes website media references where configured, not the file bytes. This export is not a replacement for a complete storage/database backup.",
      },
    };
    const filename="evendia-"+safeFilename(event.title)+"-data-"+new Date().toISOString().slice(0,10)+".json";
    return new Response(JSON.stringify(bundle,null,2),{
      status:200,
      headers:{
        "Content-Type":"application/json; charset=utf-8",
        "Content-Disposition":'attachment; filename="'+filename+'"',
        "Cache-Control":"private, no-store, max-age=0",
        "Pragma":"no-cache",
        "X-Content-Type-Options":"nosniff",
      },
    });
  }catch{
    return Response.json({error:"We couldn't prepare the event export. No event data was changed."},{
      status:500,
      headers:{"Cache-Control":"no-store"},
    });
  }
}
