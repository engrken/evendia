"use server";
import {randomUUID} from "node:crypto";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {setActiveWorkspaceCookie} from "@/lib/supabase/workspace-context";
export type WorkspaceCreateState={error?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function switchActiveWorkspaceAction(formData:FormData):Promise<never>{
 const workspaceId=String(formData.get("workspaceId")??"");
 if(!uuid.test(workspaceId))redirect("/dashboard");
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 const userId=claims?.claims?.sub;
 if(claimsError||!userId)redirect("/auth/sign-in");
 const {data:membership,error}=await supabase.from("workspace_members")
  .select("workspace_id").eq("workspace_id",workspaceId).eq("user_id",userId).maybeSingle();
 if(error||!membership)redirect("/dashboard");
 await setActiveWorkspaceCookie(workspaceId);
 revalidatePath("/dashboard");
 redirect("/dashboard");
}

export async function createWorkspaceAction(_previous:WorkspaceCreateState,formData:FormData):Promise<WorkspaceCreateState>{
 const name=String(formData.get("name")??"").trim();
 if(name.length<2||name.length>120)return {error:"Workspace name must be between 2 and 120 characters."};
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return {error:"Your session has expired. Sign in again."};
 const slug="evendia-"+name.toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,35)
  +"-"+randomUUID().slice(0,8);
 const {data:workspaceId,error}=await supabase.rpc("create_workspace",{p_name:name,p_slug:slug});
 if(error||typeof workspaceId!=="string"||!uuid.test(workspaceId))return {error:"We couldn't create this workspace. Check the name and try again."};
 await setActiveWorkspaceCookie(workspaceId);
 revalidatePath("/dashboard");
 redirect("/dashboard");
}
