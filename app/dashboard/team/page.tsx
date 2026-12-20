import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {resolveActiveWorkspaceId} from "@/lib/supabase/workspace-context";
import {WorkspaceTeamManager} from "./team-manager";
import "./team.css";

type AccessData={members?:{user_id:string;email:string|null;display_name:string|null;role:string;joined_at:string}[];invites?:{id:string;email:string;role:string;created_at:string;expires_at:string}[]};
type TransferData={id:string;target_user_id:string;target_email:string|null;target_display_name:string|null;requested_at:string;expires_at:string};
export default async function WorkspaceTeamPage(){
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 const userId=claims?.claims?.sub;
 if(claimsError||!userId)notFound();
 const {data:memberships,error}=await supabase.from("workspace_members")
  .select("workspace_id,role,created_at,workspaces(id,name)").eq("user_id",userId).order("created_at",{ascending:true});
 if(error||!memberships?.length)notFound();
 const activeWorkspaceId=await resolveActiveWorkspaceId(memberships.map(m=>m.workspace_id));
 const workspace=memberships.find(m=>m.workspace_id===activeWorkspaceId);
 if(!workspace||!["owner","admin"].includes(workspace.role))notFound();
 const details=workspace.workspaces as unknown as {id:string;name:string};
 const {data:accessData,error:accessError}=await supabase.rpc("list_workspace_access",{p_workspace_id:details.id});
 if(accessError)throw new Error("Unable to load the workspace team.");
 let pendingTransfer:TransferData|null=null;
 if(workspace.role==="owner"){
  const {data,error:transferError}=await supabase.rpc("get_workspace_ownership_transfer",{p_workspace_id:details.id});
  if(transferError)throw new Error("Unable to load the ownership transfer.");
  pendingTransfer=(data??null) as TransferData|null;
 }
 const access=(accessData??{}) as AccessData;
 return <div className="dash-page team-page">
  <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>WORKSPACE SETTINGS</span></div>
  <div className="client-access-heading"><div className="dash-eyebrow">TEAM COLLABORATION</div><h1>Your people, <em>working together.</em></h1><p>Manage who can work in {details.name}. Invitations are shared manually; invited people must sign in with the exact verified email address you specify.</p></div>
  <WorkspaceTeamManager workspaceId={details.id} workspaceName={details.name} workspaceRole={workspace.role} members={access.members??[]} invites={access.invites??[]} pendingTransfer={pendingTransfer}/>
 </div>;
}
