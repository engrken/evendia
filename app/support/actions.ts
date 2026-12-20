"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";

export type SupportActionState={error?:string;message?:string;caseId?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function signedInClient(){
  const supabase=await createClient();
  const {data,error}=await supabase.auth.getClaims();
  if(error||!data?.claims?.sub)return null;
  return supabase;
}

export async function createSupportCaseAction(
  _previous:SupportActionState,formData:FormData
):Promise<SupportActionState>{
  const category=String(formData.get("category")??"");
  const subject=String(formData.get("subject")??"").trim();
  const body=String(formData.get("body")??"").trim();
  const rawWorkspace=String(formData.get("workspaceId")??"").trim();
  const rawEvent=String(formData.get("eventId")??"").trim();
  const workspaceId=rawWorkspace?rawWorkspace:null;
  const eventId=rawEvent?rawEvent:null;
  if(workspaceId&&!uuid.test(workspaceId))return {error:"Choose a valid workspace."};
  if(eventId&&!uuid.test(eventId))return {error:"Choose a valid event."};
  if(subject.length<4||subject.length>120)return {error:"Subject must be between 4 and 120 characters."};
  if(body.length<10||body.length>4000)return {error:"Describe the issue in at least 10 characters (4,000 maximum)."};
  const supabase=await signedInClient();
  if(!supabase)return {error:"Your session has expired. Sign in again."};
  const {data,error}=await supabase.rpc("create_support_case",{
    p_workspace_id:workspaceId,p_event_id:eventId,p_category:category,p_subject:subject,p_body:body
  });
  if(error)return {error:error.message.includes("not authorized")||error.message.includes("not a member")
    ?"You no longer have access to that workspace or event. Refresh and choose an accessible item."
    :"The support case could not be created. Refresh and try again."};
  const id=(data as {id?:string}|null)?.id;
  if(!id)return {error:"The support case was created without a usable reference. Refresh your inbox."};
  revalidatePath("/dashboard/support");
  revalidatePath("/client/support");
  return {message:"Your support case has been submitted.",caseId:id};
}

export async function replyToSupportCaseAction(
  caseId:string,_previous:SupportActionState,formData:FormData
):Promise<SupportActionState>{
  if(!uuid.test(caseId))return {error:"Choose a valid support case."};
  const body=String(formData.get("body")??"").trim();
  if(!body||body.length>4000)return {error:"Reply must contain 1 to 4,000 characters."};
  const supabase=await signedInClient();
  if(!supabase)return {error:"Your session has expired. Sign in again."};
  const {error}=await supabase.rpc("reply_to_support_case",{
    p_case_id:caseId,p_body:body,p_internal:false
  });
  if(error)return {error:error.message.includes("closed")?"This case is closed and can no longer receive replies.":"Your reply could not be sent. Refresh and try again."};
  revalidatePath("/dashboard/support");
  revalidatePath("/client/support");
  revalidatePath("/dashboard/support/"+caseId);
  revalidatePath("/client/support/"+caseId);
  return {message:"Your reply has been added."};
}
