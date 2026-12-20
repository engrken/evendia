import type {ReactNode} from "react";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {resolveActiveWorkspaceId} from "@/lib/supabase/workspace-context";
import {DashboardShell} from "./dashboard-shell";
import "./dashboard.css";

type WorkspaceOption={id:string;name:string;slug:string;role:string};
export default async function DashboardLayout({children}:Readonly<{children:ReactNode}>){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=organizer");
 const supabase=await createClient();
 const {data,error}=await supabase.auth.getClaims();
 const userId=data?.claims?.sub;
 if(error||!userId)redirect("/auth/sign-in");
 const [{data:profile},{data:membershipRows}]=await Promise.all([
  supabase.from("profiles").select("display_name").eq("user_id",userId).maybeSingle(),
  supabase.from("workspace_members").select("workspace_id,role,created_at,workspaces(id,name,slug)").eq("user_id",userId).order("created_at",{ascending:true})
 ]);
 const accountLabel=profile?.display_name||(typeof data.claims.email==="string"?data.claims.email:"Evendia organizer");
 const workspaces:WorkspaceOption[]=(membershipRows??[]).flatMap(row=>{
  const workspace=row.workspaces as unknown as {id:string;name:string;slug:string}|null;
  return workspace?[{id:workspace.id,name:workspace.name,slug:workspace.slug,role:row.role}]:[];
 });
 const activeWorkspaceId=await resolveActiveWorkspaceId(workspaces.map(w=>w.id));
 const activeWorkspace=workspaces.find(w=>w.id===activeWorkspaceId)??null;
 return <DashboardShell accountLabel={accountLabel} workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} activeWorkspaceName={activeWorkspace?.name??null} activeWorkspaceRole={activeWorkspace?.role??null}>{children}</DashboardShell>;
}
