"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
export type AdminReviewState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function reviewWorkspaceVerificationAction(workspaceId:string,decision:"verified"|"needs_information"|"rejected",_previous:AdminReviewState,formData:FormData):Promise<AdminReviewState>{
 if(!uuid.test(workspaceId)||!["verified","needs_information","rejected"].includes(decision))return {error:"Choose a valid workspace and review decision."};
 const note=String(formData.get("note")??"").trim();
 if(decision!=="verified"&&note.length<5)return {error:"Add a clear reason or correction request before submitting this decision."};
 if(note.length>1200)return {error:"Review notes must be 1,200 characters or fewer."};
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return {error:"Your administrator session has expired."};
 const {data:isAdmin,error:adminError}=await supabase.rpc("is_platform_admin");
 if(adminError||isAdmin!==true)return {error:"Platform administrator AAL2 verification is required."};
 const {error}=await supabase.rpc("review_workspace_business_verification",{p_workspace_id:workspaceId,p_decision:decision,p_note:note||null});
 if(error)return {error:error.message.includes("Only submitted")?"This request is no longer awaiting review. Refresh the page.":"The review decision could not be saved. Refresh and try again."};
 revalidatePath("/admin");
 revalidatePath("/admin/tenants");
 revalidatePath("/admin/verifications");
 revalidatePath("/admin/verifications/"+workspaceId);
 return {message:decision==="verified"?"Business verification approved.":decision==="needs_information"?"Correction request recorded.":"Submission marked as not approved."};
}

 
export async function reviewWorkspaceDataRequestAction(
 requestId:string,
 decision:"under_review"|"on_hold"|"declined"|"closed",
 _previous:AdminReviewState,
 formData:FormData
):Promise<AdminReviewState>{
 if(!uuid.test(requestId)||!["under_review","on_hold","declined","closed"].includes(decision)){
  return {error:"Choose a valid request and non-destructive review decision."};
 }
 const note=String(formData.get("note")??"").trim();
 if(note.length<5||note.length>1500)return {error:"Add an administrator note between 5 and 1,500 characters."};
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return {error:"Your administrator session has expired."};
 const {data:isAdmin,error:adminError}=await supabase.rpc("is_platform_admin");
 if(adminError||isAdmin!==true)return {error:"Platform administrator AAL2 verification is required."};
 const {error}=await supabase.rpc("review_workspace_data_request",{
  p_request_id:requestId,p_decision:decision,p_note:note
 });
 if(error)return {error:"The request decision could not be saved. Refresh and verify that the request is still open."};
 revalidatePath("/admin");
 revalidatePath("/admin/data-requests");
 revalidatePath("/dashboard/data-requests");
 return {message:"Review decision saved. No workspace data was deleted."};
}
