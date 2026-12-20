"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {getActiveWorkspaceId} from "@/lib/supabase/workspace-context";
export type TeamActionState={error?:string;message?:string;inviteLink?:string;email?:string;role?:string;expiresAt?:string;transferExpiresAt?:string};
const SITE_URL=process.env.NEXT_PUBLIC_SITE_URL??"https://evendia.vercel.app";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function manager(workspaceId:string){
 if(!uuid.test(workspaceId))return null;
 const supabase=await createClient();
 const {data:claims,error}=await supabase.auth.getClaims();
 const userId=claims?.claims?.sub;
 if(error||!userId)return null;
 const activeWorkspaceId=await getActiveWorkspaceId(supabase,userId);
 if(activeWorkspaceId!==workspaceId)return null;
 const {data:member}=await supabase.from("workspace_members")
  .select("role").eq("workspace_id",workspaceId).eq("user_id",userId).maybeSingle();
 if(!member||!["owner","admin"].includes(member.role))return null;
 return supabase;
}
export async function createWorkspaceInviteAction(workspaceId:string,_previous:TeamActionState,formData:FormData):Promise<TeamActionState>{
 const email=String(formData.get("email")??"").trim().toLowerCase(),role=String(formData.get("role")??"");
 if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {error:"Enter a valid email address."};
 if(!["planner","editor","viewer"].includes(role))return {error:"Choose planner, editor, or viewer."};
 const supabase=await manager(workspaceId);if(!supabase)return {error:"Only workspace owners and admins can invite team members."};
 const {data,error}=await supabase.rpc("create_workspace_member_invite",{p_workspace_id:workspaceId,p_email:email,p_role:role});
 if(error||!data||typeof data!=="object")return {error:error?.code==="23505"?"This account is already a member.":"We couldn't create the invitation. Check the workspace access and try again."};
 const result=data as {token?:unknown;email?:unknown;role?:unknown;expires_at?:unknown};
 if(typeof result.token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(result.token))return {error:"The invitation could not be prepared. Create a replacement link."};
 revalidatePath("/dashboard/team");
 return {inviteLink:new URL("/workspace-invites/"+result.token,SITE_URL).toString(),email:typeof result.email==="string"?result.email:email,role:typeof result.role==="string"?result.role:role,expiresAt:typeof result.expires_at==="string"?result.expires_at:""};
}
export async function revokeWorkspaceInviteAction(workspaceId:string,inviteId:string){
 if(!uuid.test(inviteId))return;
 const supabase=await manager(workspaceId);
 if(!supabase)throw new Error("Workspace manager access required");
 const {data:access,error:accessError}=await supabase.rpc("list_workspace_access",{p_workspace_id:workspaceId});
 const invites=(access as {invites?:{id:string}[]}|null)?.invites??[];
 if(accessError||!invites.some(invite=>invite.id===inviteId))throw new Error("This invitation is not part of the active workspace.");
 const {error}=await supabase.rpc("revoke_workspace_member_invite",{p_invite_id:inviteId});
 if(error)throw new Error("Unable to revoke invitation.");
 revalidatePath("/dashboard/team");
}
export async function updateWorkspaceMemberRoleAction(workspaceId:string,userId:string,formData:FormData){if(!uuid.test(userId))return;const role=String(formData.get("role")??"");if(!["planner","editor","viewer"].includes(role))return;const supabase=await manager(workspaceId);if(!supabase)throw new Error("Workspace manager access required");const {error}=await supabase.rpc("update_workspace_member_role",{p_workspace_id:workspaceId,p_member_user_id:userId,p_role:role});if(error)throw new Error("Unable to update workspace member role.");revalidatePath("/dashboard/team");}
export async function removeWorkspaceMemberAction(workspaceId:string,userId:string){if(!uuid.test(userId))return;const supabase=await manager(workspaceId);if(!supabase)throw new Error("Workspace manager access required");const {error}=await supabase.rpc("remove_workspace_member",{p_workspace_id:workspaceId,p_member_user_id:userId});if(error)throw new Error("Unable to remove workspace member.");revalidatePath("/dashboard/team");revalidatePath("/dashboard");}
export async function acceptWorkspaceInviteAction(token:string){if(!/^[A-Za-z0-9_-]{43}$/.test(token))redirect("/workspace-invites/invalid");const supabase=await createClient();const {data:claims,error:claimsError}=await supabase.auth.getClaims();if(claimsError||!claims?.claims?.sub)redirect("/auth/sign-in?next="+encodeURIComponent("/workspace-invites/"+token));const {error}=await supabase.rpc("accept_workspace_member_invite",{p_token:token});if(error){const status=/verified email address/i.test(error.message)?"email":"invalid";redirect("/workspace-invites/"+token+"?status="+status);}revalidatePath("/dashboard");revalidatePath("/dashboard/team");redirect("/dashboard");}

export async function createWorkspaceOwnershipTransferAction(workspaceId:string,_previous:TeamActionState,formData:FormData):Promise<TeamActionState>{
 const targetUserId=String(formData.get("targetUserId")??"");
 if(!uuid.test(targetUserId))return {error:"Select an existing workspace member."};
 const supabase=await manager(workspaceId);
 if(!supabase)return {error:"Workspace owner access is required to transfer ownership."};
 const {data,error}=await supabase.rpc("create_workspace_ownership_transfer",{p_workspace_id:workspaceId,p_target_user_id:targetUserId});
 if(error||!data||typeof data!=="object")return {error:error?.message.includes("already awaiting")?"An ownership offer is already awaiting a response.":"We couldn't create the ownership offer. Confirm the selected person is an active workspace member and that you are the current owner."};
 const result=data as {expires_at?:unknown};
 revalidatePath("/dashboard/team");
 revalidatePath("/dashboard/ownership");
 return {message:"Ownership offer sent to the selected workspace member.",transferExpiresAt:typeof result.expires_at==="string"?result.expires_at:""};
}
export async function cancelWorkspaceOwnershipTransferAction(workspaceId:string,formData:FormData):Promise<never>{
 const transferId=String(formData.get("transferId")??"");
 if(!uuid.test(transferId))redirect("/dashboard/team?transfer=unavailable");
 const supabase=await manager(workspaceId);
 if(!supabase)redirect("/auth/sign-in");
 const {error}=await supabase.rpc("cancel_workspace_ownership_transfer",{p_transfer_id:transferId});
 if(error)redirect("/dashboard/team?transfer=unavailable");
 revalidatePath("/dashboard/team");
 revalidatePath("/dashboard/ownership");
 redirect("/dashboard/team?transfer=cancelled");
}
