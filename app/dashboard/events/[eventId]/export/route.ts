import { getCurrentUserId } from "@/lib/supabase/data";
import { bytesToReadableStream, createZipStream, type ZipStreamEntry } from "@/lib/backup/zip-stream";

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

const privateMediaBucket = "evendia-event-media";
const publicMediaBucket = "evendia-public-event-media";
const maxMediaBytes = 5 * 1024 * 1024;
const imageTypes: Record<string,string> = { jpg:"image/jpeg", png:"image/png", webp:"image/webp" };

function isEventMediaPath(path:string,workspaceId:string,eventId:string) {
  const parts=path.split("/");
  return parts.length===3 && parts[0]===workspaceId && parts[1]===eventId
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(parts[2]);
}

function mediaTypeForPath(path:string) {
  const extension=path.slice(path.lastIndexOf(".")+1).toLowerCase();
  const contentType=imageTypes[extension];
  if(!contentType) throw new Error("The event website references an unsupported media type.");
  return {extension,contentType};
}

function validateMediaBlob(blob:Blob,contentType:string) {
  if(blob.size===0 || blob.size>maxMediaBytes) throw new Error("An event image is empty or exceeds the allowed 5 MB limit.");
  if(blob.type && blob.type!=="application/octet-stream" && blob.type!==contentType) {
    throw new Error("An event image has an unexpected content type.");
  }
}

export async function GET(request:Request,{params}:{params:Promise<{eventId:string}>}) {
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

    const generatedAt=new Date().toISOString();
    const bundle={
      format:"evendia-event-data-export",
      schemaVersion:2,
      generatedAt,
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

    const eventFilename=safeFilename(event.title);
    const backupDate=generatedAt.slice(0,10);
    if(new URL(request.url).searchParams.get("format")==="json") {
      const filename="evendia-"+eventFilename+"-data-"+backupDate+".json";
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
    }

    const media:{entryName:string;kind:string;contentType:string;blob:Blob}[]=[];
    let privateCoverEntry:string|null=null;
    let publicCoverEntry:string|null=null;
    const privatePath=website?.cover_image_path??null;
    if(privatePath) {
      if(!isEventMediaPath(privatePath,workspaceId,eventId)) {
        throw new Error("The private website cover reference is invalid. The backup was not created.");
      }
      const {contentType,extension}=mediaTypeForPath(privatePath);
      const {data,error}=await supabase.storage.from(privateMediaBucket).download(privatePath);
      if(error || !data) throw new Error("The private website cover image could not be downloaded.");
      validateMediaBlob(data,contentType);
      privateCoverEntry="media/private-cover."+extension;
      media.push({entryName:privateCoverEntry,kind:"private_cover",contentType,blob:data});
    }

    const publishedContent=website?.published_content as Record<string,unknown>|null;
    const referencedPublicPath=publishedContent && typeof publishedContent==="object"
      && typeof publishedContent.coverImagePath==="string" ? publishedContent.coverImagePath : null;
    if(referencedPublicPath) {
      if(!isEventMediaPath(referencedPublicPath,workspaceId,eventId)) {
        throw new Error("The published website cover reference is invalid. The backup was not created.");
      }
      const {contentType,extension}=mediaTypeForPath(referencedPublicPath);
      const {data:{publicUrl}}=supabase.storage.from(publicMediaBucket).getPublicUrl(referencedPublicPath);
      const configuredUrl=process.env.NEXT_PUBLIC_SUPABASE_URL;
      if(!configuredUrl || new URL(publicUrl).origin!==new URL(configuredUrl).origin) {
        throw new Error("The public website image URL could not be verified.");
      }
      const response=await fetch(publicUrl,{cache:"no-store",redirect:"error"});
      if(!response.ok) throw new Error("The approved public website cover image could not be downloaded.");
      const blob=await response.blob();
      validateMediaBlob(blob,contentType);
      publicCoverEntry="media/public-cover."+extension;
      media.push({entryName:publicCoverEntry,kind:"public_cover",contentType,blob});
    }

    const backupWebsite=website?{
      ...website,
      cover_image_path:privateCoverEntry,
      published_content:publishedContent?{
        ...publishedContent,
        coverImagePath:publicCoverEntry,
      }:website.published_content,
    }:null;
    const backupBundle={
      format:"evendia-event-backup",
      schemaVersion:1,
      eventDataSchemaVersion:2,
      generatedAt,
      event:exportableEvent,
      records:{
        households,
        guests,
        invitations,
        rsvps,
        guestAudit:audit,
        rsvpAudit,
        website:backupWebsite,
        seating:{rooms:charts,tables,assignments,versions},
      },
      exportScope:{
        includesPrivateGuestContactDetails:true,
        includesArchivedGuestAndHouseholdRecords:true,
        includesInvitationMetadata:true,
        includesRsvpAudit:true,
        includesInvitationTokenHashes:false,
        includesRawInvitationLinks:false,
        includesUploadedMediaFiles:true,
        mediaNote:"The archive includes only the current private website cover and, when configured, its separately published public copy. Their paths are rewritten to package-relative filenames. Unreferenced Storage objects are not included; this is not a whole-project database or Storage backup.",
      },
    };
    const manifest={
      format:"evendia-event-backup-manifest",
      schemaVersion:1,
      generatedAt,
      files:["event.json","README.txt","backup-manifest.json",...media.map((item)=>item.entryName)],
      media:media.map((item)=>({
        path:item.entryName,
        type:item.kind,
        contentType:item.contentType,
        sizeBytes:item.blob.size,
      })),
      limitations:[
        "This is an event-level portability package, not a complete Supabase database backup.",
        "It does not contain Auth users, workspace memberships, invitation token hashes, or raw invitation links.",
        "Only media referenced by the current event website cover fields is included; unreferenced Storage objects are omitted.",
        "An automated import/restore workflow is not yet available.",
      ],
    };
    const readme=[
      "EVENDIA EVENT BACKUP",
      "",
      "event.json contains the event's private records, guest contact details, invitation metadata, RSVP responses and history, website settings, and seating data.",
      "Files under media/ are the current website cover image references included in this archive. Package-relative paths replace the original Storage object paths.",
      "",
      "SECURITY: This archive contains private guest information. Store it securely and share it only with authorized event organizers.",
      "",
      "LIMITATIONS: This is an event-level portability package, not a complete project backup or an automated restore file. It excludes account credentials, Auth users, workspace memberships, invitation token hashes, raw invitation links, and unreferenced Storage objects. A complete database/Storage recovery procedure and automated event import are separate work.",
    ].join("\n");
    const zipEntries:ZipStreamEntry[]=[
      {name:"event.json",stream:bytesToReadableStream(new TextEncoder().encode(JSON.stringify(backupBundle,null,2)))},
      ...media.map((item)=>({name:item.entryName,stream:item.blob.stream()})),
      {name:"backup-manifest.json",stream:bytesToReadableStream(new TextEncoder().encode(JSON.stringify(manifest,null,2)))},
      {name:"README.txt",stream:bytesToReadableStream(new TextEncoder().encode(readme))},
    ];
    const filename="evendia-"+eventFilename+"-backup-"+backupDate+".zip";
    return new Response(createZipStream(zipEntries),{
      status:200,
      headers:{
        "Content-Type":"application/zip",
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
