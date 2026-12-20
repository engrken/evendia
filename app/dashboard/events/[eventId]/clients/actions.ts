"use server";
import {revalidatePath} from "next/cache";
import {getCurrentEvent} from "@/lib/supabase/data";
import {getCurrentUserId} from "@/lib/supabase/data";

export type ClientInviteState={error?:string;inviteLink?:string;email?:string;expiresAt?:string};
const SITE_URL=process.env.NEXT_PUBLIC_SITE_URL??"https://evendia.vercel.app";

export async function createClientInviteAction(eventId:string,_previous:ClientInviteState,formData:FormData):Promise<ClientInviteState>{
 const email=String(formData.get("email")??"").trim().toLowerCase();
 if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {error:"Enter a valid client email address."};
 const event=await getCurrentEvent(eventId);
 if(!event||event.archived_at)return {error:"This active event could not be found."};
 const context=await getCurrentUserId();
 if(!context)return {error:"Sign in again before managing client access."};
 const {data,error}=await context.supabase.rpc("create_event_client_invite",{p_event_id:eventId,p_email:email});
 if(error||!data||typeof data!=="object")return {error:"We couldn't create the client invitation. Confirm that you are the event owner or admin."};
 const result=data as {token?:unknown;email?:unknown;expires_at?:unknown};
 if(typeof result.token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(result.token))return {error:"The invitation was created, but we couldn't prepare its share link. Create a new invitation."};
 const inviteLink=new URL("/client-invites/"+result.token,SITE_URL).toString();
 revalidatePath("/dashboard/events/"+eventId+"/clients");
 return {inviteLink,email:typeof result.email==="string"?result.email:email,expiresAt:typeof result.expires_at==="string"?result.expires_at:""};
}

export async function revokeClientInviteAction(eventId:string,inviteId:string){
 const event=await getCurrentEvent(eventId);
 if(!event||event.archived_at)throw new Error("This event is not part of the active workspace.");
 const context=await getCurrentUserId();
 if(!context)throw new Error("Authentication required");
 const {data:access,error:accessError}=await context.supabase.rpc("list_event_client_access",{p_event_id:eventId});
 const invites=(access as {invites?:{id:string}[]}|null)?.invites??[];
 if(accessError||!invites.some(invite=>invite.id===inviteId))throw new Error("This invitation is not part of the active event.");
 const {error}=await context.supabase.rpc("revoke_event_client_invite",{p_invite_id:inviteId});
 if(error)throw new Error("Unable to revoke this client invitation.");
 revalidatePath("/dashboard/events/"+eventId+"/clients");
}

export async function revokeClientAccessAction(eventId:string,clientUserId:string){
 const event=await getCurrentEvent(eventId);
 if(!event||event.archived_at)throw new Error("This event is not part of the active workspace.");
 const context=await getCurrentUserId();
 if(!context)throw new Error("Authentication required");
 const {data:access,error:accessError}=await context.supabase.rpc("list_event_client_access",{p_event_id:eventId});
 const members=(access as {members?:{user_id:string}[]}|null)?.members??[];
 if(accessError||!members.some(member=>member.user_id===clientUserId))throw new Error("This client is not assigned to the active event.");
 const {error}=await context.supabase.rpc("set_event_client_access",{p_event_id:eventId,p_client_user_id:clientUserId,p_active:false});
 if(error)throw new Error("Unable to revoke this client's event access.");
 revalidatePath("/dashboard/events/"+eventId+"/clients");
 revalidatePath("/client");
}
