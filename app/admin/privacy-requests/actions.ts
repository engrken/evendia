"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
export type PlatformPrivacyState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses=new Set(["reviewing","on_hold","completed","declined"]);
export async function reviewEventDataRightsRequestAction(_previous:PlatformPrivacyState,formData:FormData):Promise<PlatformPrivacyState>{
 const requestId=String(formData.get("requestId")??""),status=String(formData.get("status")??""),note=String(formData.get("note")??"").trim(),response=String(formData.get("response")??"").trim();
 if(!uuid.test(requestId)||!statuses.has(status))return {error:"Choose a valid privacy request and review status."};
 if(note.length<5||note.length>1500)return {error:"Add an internal review note between 5 and 1,500 characters."};
 if(response.length<5||response.length>1500)return {error:"Add a requester-facing response between 5 and 1,500 characters."};
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return {error:"Your administrator session has expired."};
 const {data:isAdmin,error:adminError}=await supabase.rpc("is_platform_admin");
 if(adminError||isAdmin!==true)return {error:"Platform administrator AAL2 verification is required."};
 const {error}=await supabase.rpc("review_platform_event_data_rights_request",{p_request_id:requestId,p_status:status,p_note:note,p_response:response});
 if(error)return {error:"The privacy review could not be saved. Refresh and confirm that the request remains open."};
 revalidatePath("/admin/privacy-requests");revalidatePath("/client/privacy");
 return {message:"Platform review saved. The response is available in the requester's authenticated portal or active guest invitation."};
}
