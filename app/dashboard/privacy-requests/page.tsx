import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {resolveActiveWorkspaceId} from "@/lib/supabase/workspace-context";
import {GuestRequestManager} from "./guest-request-manager";
import "./privacy-requests.css";
type Item={id:string;event_id:string;event_title:string;guest_name:string;request_type:string;details:string;organizer_status:string;organizer_note:string|null;created_at:string;updated_at:string};
export default async function GuestPrivacyRequestsPage(){
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims(),userId=claims?.claims?.sub;
 if(claimsError||!userId)redirect("/auth/sign-in");
 const {data:memberships,error}=await supabase.from("workspace_members").select("workspace_id,role,created_at,workspaces(id,name)").eq("user_id",userId).order("created_at",{ascending:true});
 if(error||!memberships?.length)notFound();
 const workspaceId=await resolveActiveWorkspaceId(memberships.map(m=>m.workspace_id)),membership=memberships.find(m=>m.workspace_id===workspaceId);
 if(!membership||!["owner","admin"].includes(membership.role))notFound();
 const workspace=membership.workspaces as unknown as {id:string;name:string}|null;
 if(!workspace)notFound();
 const {data,error:requestError}=await supabase.rpc("get_workspace_guest_data_rights_requests",{p_workspace_id:workspace.id});
 if(requestError)throw new Error("Unable to load guest privacy requests.");
 const requests=((data as {requests?:Item[]}|null)?.requests??[]);
 return <div className="dash-page guest-rights-page">
  <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>WORKSPACE / PRIVACY</span></div>
  <div className="dash-eyebrow">GUEST DATA RIGHTS</div><h1>Guest privacy <em>requests.</em></h1>
  <p className="guest-rights-intro">Review requests submitted through verified private invitations for {workspace.name}. Access is limited to workspace owners and administrators. Every response is audited.</p>
  <div className="guest-rights-safety"><strong>Handling boundary</strong><p>Review the request, verify the guest and scope, and follow your privacy responsibilities. Marking a request fulfilled records your response only; it does not automatically export or delete records. Platform-level questions and escalations remain visible to Evendia's privacy team.</p></div>
  <GuestRequestManager requests={requests}/>
 </div>;
}