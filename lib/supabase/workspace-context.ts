import "server-only";
import {cookies} from "next/headers";
import type {createClient} from "@/lib/supabase/server";

export const ACTIVE_WORKSPACE_COOKIE="evendia_active_workspace_id";
type SupabaseClient=Awaited<ReturnType<typeof createClient>>;

export async function resolveActiveWorkspaceId(workspaceIds:string[]):Promise<string|null>{
 if(!workspaceIds.length)return null;
 const cookieStore=await cookies();
 const requested=cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
 return requested&&workspaceIds.includes(requested)?requested:workspaceIds[0];
}

export async function getActiveWorkspaceId(supabase:SupabaseClient,userId:string,knownWorkspaceIds?:string[]):Promise<string|null>{
 let workspaceIds=knownWorkspaceIds;
 if(!workspaceIds){
  const {data,error}=await supabase.from("workspace_members").select("workspace_id").eq("user_id",userId).order("created_at",{ascending:true});
  if(error||!data?.length)return null;
  workspaceIds=data.map(row=>row.workspace_id);
 }
 return resolveActiveWorkspaceId(workspaceIds);
}

export async function setActiveWorkspaceCookie(workspaceId:string){
 const cookieStore=await cookies();
 cookieStore.set(ACTIVE_WORKSPACE_COOKIE,workspaceId,{
  httpOnly:true,
  secure:process.env.NODE_ENV==="production",
  sameSite:"lax",
  path:"/dashboard",
  maxAge:60*60*24*365
 });
}
