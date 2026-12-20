"use server";
import {createClient} from "@/lib/supabase/server";
export type GuestSafetyReportState={error?:string;message?:string};
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const categories=new Set(["privacy_concern","harassment_safety","misleading_information","invitation_misuse","other"]);
export async function submitGuestSafetyReportAction(_previous:GuestSafetyReportState,formData:FormData):Promise<GuestSafetyReportState>{
  const token=String(formData.get("token")??"");
  const category=String(formData.get("category")??"");
  const details=String(formData.get("details")??"").trim();
  const website=String(formData.get("website")??"").trim();
  if(website)return {message:"Thank you. If your report is eligible, Evendia will review it."};
  if(!tokenPattern.test(token))return {error:"This invitation is unavailable. Please ask the host for a current link."};
  if(!categories.has(category))return {error:"Choose a report category."};
  if(details.length<15||details.length>2000)return {error:"Describe the concern in 15 to 2,000 characters."};
  try{
    const supabase=await createClient();
    const {data,error}=await supabase.rpc("submit_guest_safety_report",{p_token:token,p_category:category,p_details:details});
    if(error)return {error:"Your report could not be submitted. Please refresh and try again."};
    const result=data as {ok?:boolean;reason?:string}|null;
    if(result?.ok===true)return {message:"Your report has been sent to Evendia's platform review team. The event host will not see it."};
    if(result?.reason==="rate_limited")return {error:"This invitation has reached its report limit. Please try again after 24 hours."};
    if(result?.reason==="unavailable")return {error:"This invitation is no longer valid. Please ask the host for a current link."};
    return {error:"Check the report details and try again."};
  }catch{return {error:"Your report could not be submitted. Please refresh and try again."};}
}
const dataRightsTypes=new Set(["access","rectification","erasure","restriction","objection","portability","other"]);
export async function submitGuestDataRightsRequestAction(_previous:GuestSafetyReportState,formData:FormData):Promise<GuestSafetyReportState>{
  const token=String(formData.get("token")??"");
  const requestType=String(formData.get("requestType")??"");
  const details=String(formData.get("details")??"").trim();
  if(!tokenPattern.test(token))return {error:"This invitation is unavailable. Please ask the host for a current link."};
  if(!dataRightsTypes.has(requestType))return {error:"Choose a valid privacy request type."};
  if(details.length<15||details.length>2000)return {error:"Describe the request in 15 to 2,000 characters."};
  try{
    const supabase=await createClient();
    const {data,error}=await supabase.rpc("submit_guest_data_rights_request",{p_token:token,p_request_type:requestType,p_details:details});
    if(error)return {error:"Your privacy request could not be submitted. Please refresh and try again."};
    const result=data as {ok?:boolean;reason?:string}|null;
    if(result?.ok===true)return {message:"Your privacy request has been recorded for the event organizer and Evendia's privacy review. Submission does not automatically disclose or delete information."};
    if(result?.reason==="rate_limited")return {error:"This invitation has reached its privacy-request submission limit. Please try again after 24 hours."};
    if(result?.reason==="already_pending")return {error:"A privacy request is already open for this invitation. Please use the existing request or contact Evendia support."};
    if(result?.reason==="unavailable")return {error:"This invitation is no longer valid. Please ask the host for a current link."};
    return {error:"Check the request details and try again."};
  }catch{return {error:"Your privacy request could not be submitted. Please refresh and try again."};}
}