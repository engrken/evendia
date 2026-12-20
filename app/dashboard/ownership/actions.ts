"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {setActiveWorkspaceCookie} from "@/lib/supabase/workspace-context";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function acceptWorkspaceOwnershipTransferAction(formData:FormData):Promise<never>{
 const transferId=String(formData.get("transferId")??"");
 if(!uuid.test(transferId))redirect("/dashboard/ownership?status=unavailable");
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)redirect("/auth/sign-in");
 const {data,error}=await supabase.rpc("accept_workspace_ownership_transfer",{p_transfer_id:transferId});
 if(error||!data||typeof data!=="object")redirect("/dashboard/ownership?status=unavailable");
 const result=data as {workspace_id?:unknown;status?:unknown};
 if(result.status==="expired")redirect("/dashboard/ownership?status=expired");
 if(result.status!=="accepted"||typeof result.workspace_id!=="string")redirect("/dashboard/ownership?status=unavailable");
 await setActiveWorkspaceCookie(result.workspace_id);
 revalidatePath("/dashboard");
 revalidatePath("/dashboard/team");
 revalidatePath("/dashboard/ownership");
 redirect("/dashboard");
}
export async function declineWorkspaceOwnershipTransferAction(formData:FormData):Promise<never>{
 const transferId=String(formData.get("transferId")??"");
 if(!uuid.test(transferId))redirect("/dashboard/ownership?status=unavailable");
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)redirect("/auth/sign-in");
 const {error}=await supabase.rpc("decline_workspace_ownership_transfer",{p_transfer_id:transferId});
 if(error)redirect("/dashboard/ownership?status=unavailable");
 revalidatePath("/dashboard/ownership");
 redirect("/dashboard/ownership?status=declined");
}
