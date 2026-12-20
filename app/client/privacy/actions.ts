"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
export type ClientPrivacyState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const types=new Set(["access","rectification","erasure","restriction","objection","portability","other"]);
export async function submitClientDataRightsRequestAction(_previous:ClientPrivacyState,formData:FormData):Promise<ClientPrivacyState>{
 const eventId=String(formData.get("eventId")??"").trim(),requestType=String(formData.get("requestType")??""),details=String(formData.get("details")??"").trim();
 if(eventId&&!uuid.test(eventId))return {error:"Choose a valid assigned event."};
 if(!types.has(requestType))return {error:"Choose a valid request type."};
 if(details.length<15||details.length>2000)return {error:"Describe the request in 15 to 2,000 characters."};
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return {error:"Your client session has expired. Sign in again."};
 const {error}=await supabase.rpc("submit_client_data_rights_request",{p_event_id:eventId||null,p_request_type:requestType,p_details:details});
 if(error)return {error:error.message.includes("already exists")?"You already have an open privacy request. Review its status below.":"Your privacy request could not be submitted. Confirm that you still have active client access and try again."};
 revalidatePath("/client/privacy");
 return {message:"Your privacy request has been submitted to Evendia for review. It does not automatically disclose or delete information."};
}
export async function withdrawClientDataRightsRequestAction(_previous:ClientPrivacyState,formData:FormData):Promise<ClientPrivacyState>{
 const requestId=String(formData.get("requestId")??"");
 if(!uuid.test(requestId))return {error:"Choose a valid request."};
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return {error:"Your client session has expired. Sign in again."};
 const {error}=await supabase.rpc("withdraw_my_client_data_rights_request",{p_request_id:requestId});
 if(error)return {error:"This request could not be withdrawn. Refresh and check its current status."};
 revalidatePath("/client/privacy");
 return {message:"Your privacy request was withdrawn. No information was deleted."};
}