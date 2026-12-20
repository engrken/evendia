import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {resolveActiveWorkspaceId} from "@/lib/supabase/workspace-context";
import {DataRequestManager} from "./data-request-manager";
import "./data-requests.css";

type DataRequest={id:string;status:string;request_reason:string;requested_at:string;updated_at:string;reviewed_at:string|null;review_note:string|null;closed_at:string|null};

export default async function WorkspaceDataRequestsPage(){
  const supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  const userId=claims?.claims?.sub;
  if(claimsError||!userId)redirect("/auth/sign-in");
  const {data:memberships,error}=await supabase.from("workspace_members")
    .select("workspace_id,role,created_at,workspaces(id,name)")
    .eq("user_id",userId).order("created_at",{ascending:true});
  if(error||!memberships?.length)notFound();
  const activeWorkspaceId=await resolveActiveWorkspaceId(memberships.map(item=>item.workspace_id));
  const activeMembership=memberships.find(item=>item.workspace_id===activeWorkspaceId);
  if(!activeMembership||activeMembership.role!=="owner")notFound();
  const workspace=activeMembership.workspaces as unknown as {id:string;name:string}|null;
  if(!workspace)notFound();
  const {data,error:requestError}=await supabase.rpc("get_my_workspace_data_requests",{p_workspace_id:workspace.id});
  if(requestError)throw new Error("Unable to load workspace data requests.");
  const requests=((data as {requests?:DataRequest[]}|null)?.requests??[]);
  return <div className="dash-page data-requests-page">
    <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>WORKSPACE SETTINGS</span></div>
    <div className="dash-eyebrow">DATA RIGHTS AND RETENTION</div>
    <h1>Privacy and <em>data requests.</em></h1>
    <p className="data-request-intro">Manage a formal request concerning {workspace.name}. This owner-only workflow records a request for review and does not trigger deletion.</p>
    <DataRequestManager workspaceId={workspace.id} requests={requests}/>
  </div>;
}
