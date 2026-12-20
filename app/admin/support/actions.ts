"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
import type {SupportActionState} from "@/app/support/actions";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function requireAal2Admin(){
  const supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  if(claimsError||!claims?.claims?.sub)return null;
  const {data:isAdmin,error}=await supabase.rpc("is_platform_admin");
  if(error||isAdmin!==true)return null;
  return supabase;
}

export async function adminReplyToSupportCaseAction(
  caseId:string,_previous:SupportActionState,formData:FormData
):Promise<SupportActionState>{
  if(!uuid.test(caseId))return {error:"Choose a valid support case."};
  const body=String(formData.get("body")??"").trim();
  const internal=String(formData.get("internal")??"") === "yes";
  if(body.length<1||body.length>4000)return {error:"Message must contain 1 to 4,000 characters."};
  const supabase=await requireAal2Admin();
  if(!supabase)return {error:"Platform administrator AAL2 verification is required."};
  const {error}=await supabase.rpc("reply_to_support_case",{p_case_id:caseId,p_body:body,p_internal:internal});
  if(error)return {error:"The response could not be saved. Refresh and verify that the case is still open."};
  revalidatePath("/admin/support");
  revalidatePath("/admin/support/"+caseId);
  return {message:internal?"Internal note saved.":"Reply sent to the requester."};
}

export async function updateSupportCaseAction(
  caseId:string,_previous:SupportActionState,formData:FormData
):Promise<SupportActionState>{
  if(!uuid.test(caseId))return {error:"Choose a valid support case."};
  const status=String(formData.get("status")??"");
  const priority=String(formData.get("priority")??"");
  const note=String(formData.get("note")??"").trim();
  if(!["open","in_progress","waiting_on_requester","resolved","closed"].includes(status))return {error:"Choose a valid support status."};
  if(!["normal","high","urgent"].includes(priority))return {error:"Choose a valid priority."};
  if(note.length<5||note.length>1500)return {error:"Record a review note between 5 and 1,500 characters."};
  const supabase=await requireAal2Admin();
  if(!supabase)return {error:"Platform administrator AAL2 verification is required."};
  const {error}=await supabase.rpc("update_support_case",{
    p_case_id:caseId,p_status:status,p_priority:priority,p_note:note
  });
  if(error)return {error:"The case update could not be saved. Refresh and try again."};
  revalidatePath("/admin/support");
  revalidatePath("/admin/support/"+caseId);
  return {message:"Support case updated."};
}
