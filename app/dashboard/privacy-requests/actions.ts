"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
export type GuestRequestReviewState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses=new Set(["acknowledged","in_progress","needs_information","fulfilled","declined"]);
export async function updateGuestDataRightsRequestAction(_previous:GuestRequestReviewState,formData:FormData):Promise<GuestRequestReviewState>{
 const requestId=String(formData.get("requestId")??""),status=String(formData.get("status")??""),note=String(formData.get("note")??"").trim();
 if(!uuid.test(requestId)||!statuses.has(status))return {error:"Choose a valid request status."};
 if(note.length<5||note.length>1000)return {error:"Add a response note between 5 and 1,000 characters."};
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return {error:"Your organizer session has expired."};
 const {error}=await supabase.rpc("update_workspace_guest_data_rights_request",{p_request_id:requestId,p_status:status,p_note:note});
 if(error)return {error:"The request update could not be saved. Confirm your current workspace role and refresh."};
 revalidatePath("/dashboard/privacy-requests");
 return {message:"Guest privacy request updated. No information was disclosed or deleted automatically."};
}