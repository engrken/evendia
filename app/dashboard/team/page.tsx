import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {WorkspaceTeamManager} from "./team-manager";
import "./team.css";

type AccessData={members?:{user_id:string;email:string|null;display_name:string|null;role:string;joined_at:string}[];invites?:{id:string;email:string;role:string;created_at:string;expires_at:string}[]};
export default async function WorkspaceTeamPage(){
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 const userId=claims?.claims?.sub;
 if(claimsError||!userId)notFound();
 const {data:memberships,error}=await supabase.from("workspace_members").select("workspace_id,role,workspaces(id,name)").eq("user_id",userId);
 if(error||!memberships?.length)notFound();
 const manageable=memberships.filter((m)=>["owner","admin"].includes(m.role));
 if(!manageable.length)notFound();
 const workspace=manageable[0];
 const details=workspace.workspaces as unknown as {id:string;name:string};
 const {data:accessData,error:accessError}=await supabase.rpc("list_workspace_access",{p_workspace_id:details.id});
 if(accessError)throw new Error("Unable to load the workspace team.");
 const access=(accessData??{}) as AccessData;
 return <div className="dash-page team-page">
  <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>WORKSPACE SETTINGS</span></div>
  <div className="client-access-heading"><div className="dash-eyebrow">TEAM COLLABORATION</div><h1>Your people, <em>working together.</em></h1><p>Manage who can work in {details.name}. Invitations are shared manually; invited people must sign in with the exact verified email address you specify.</p></div>
  <WorkspaceTeamManager workspaceId={details.id} workspaceName={details.name} members={access.members??[]} invites={access.invites??[]}/>
 </div>;
}
