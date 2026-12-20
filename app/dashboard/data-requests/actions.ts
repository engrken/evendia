"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";

export type DataRequestActionState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function requireOwnerWorkspace(workspaceId:string){
  if(!uuid.test(workspaceId))return {error:"Choose a valid workspace."} as const;
  const supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  const userId=claims?.claims?.sub;
  if(claimsError||!userId)return {error:"Your session has expired. Sign in again."} as const;
  const {data:membership,error}=await supabase.from("workspace_members")
    .select("role").eq("workspace_id",workspaceId).eq("user_id",userId).maybeSingle();
  if(error||membership?.role!=="owner")return {error:"Only the current workspace owner can manage a workspace-erasure request."} as const;
  return {supabase} as const;
}

export async function requestWorkspaceErasureAction(
  workspaceId:string,_previous:DataRequestActionState,formData:FormData
):Promise<DataRequestActionState>{
  const reason=String(formData.get("reason")??"").trim();
  if(reason.length<10||reason.length>1000)return {error:"Please provide a reason between 10 and 1,000 characters."};
  const access=await requireOwnerWorkspace(workspaceId);
  if("error" in access)return {error:access.error};
  const {error}=await access.supabase.rpc("request_workspace_data_erasure",{
    p_workspace_id:workspaceId,p_reason:reason
  });
  if(error)return {error:error.message.includes("already exists")?"An active request is already recorded for this workspace. Refresh the page to view it.":"The request could not be submitted. Refresh and try again."};
  revalidatePath("/dashboard/data-requests");
  return {message:"Your request has been submitted for review. No workspace data has been deleted."};
}

export async function withdrawWorkspaceErasureAction(
  workspaceId:string,_previous:DataRequestActionState,formData:FormData
):Promise<DataRequestActionState>{
  const requestId=String(formData.get("requestId")??"");
  if(!uuid.test(requestId))return {error:"Choose a valid request."};
  const access=await requireOwnerWorkspace(workspaceId);
  if("error" in access)return {error:access.error};
  const {error}=await access.supabase.rpc("withdraw_workspace_data_request",{p_request_id:requestId});
  if(error)return {error:"The request could not be withdrawn. It may already have been closed; refresh and review its status."};
  revalidatePath("/dashboard/data-requests");
  return {message:"The request was withdrawn. No workspace data has been deleted."};
}
