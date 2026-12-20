import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {NewSupportCaseForm,SupportCaseList,type EventChoice,type SupportCaseSummary,type WorkspaceChoice} from "@/app/support/support-components";
import "./../../support/support.css";

export default async function OrganizerSupportPage(){
  const supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  const userId=claims?.claims?.sub;
  if(claimsError||!userId)redirect("/auth/sign-in");
  const {data:memberships}=await supabase.from("workspace_members")
    .select("workspace_id,workspaces(id,name)").eq("user_id",userId);
  const workspaceOptions:WorkspaceChoice[]=(memberships??[]).flatMap(item=>{
    const workspace=item.workspaces as unknown as {id:string;name:string}|null;
    return workspace?[{id:workspace.id,name:workspace.name}]:[];
  });
  const workspaceIds=workspaceOptions.map(item=>item.id);
  const {data:eventRows}=workspaceIds.length?await supabase.from("events")
    .select("id,title,workspace_id").in("workspace_id",workspaceIds).is("archived_at",null)
    .order("created_at",{ascending:false}).limit(100):{data:[]};
  const eventOptions=(eventRows??[]) as EventChoice[];
  const {data,error}=await supabase.rpc("list_my_support_cases",{p_limit:100});
  if(error)throw new Error("Unable to load your support inbox.");
  const cases=((data as {cases?:SupportCaseSummary[]}|null)?.cases??[]);
  return <div className="dash-page support-page">
    <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>HELP AND SUPPORT</span></div>
    <div className="support-page-heading"><div><div className="dash-eyebrow">EVENDIA SUPPORT</div><h1>We're here to <em>help.</em></h1><p>Open a private support case, share a technical issue, or raise a privacy or safety concern. Your requests and replies stay within your signed-in account.</p></div></div>
    <div className="support-layout">
      <NewSupportCaseForm workspaceOptions={workspaceOptions} eventOptions={eventOptions}/>
      <section className="support-inbox-panel"><div className="dash-eyebrow">YOUR REQUESTS</div><h2>Support inbox</h2><SupportCaseList cases={cases}/></section>
    </div>
  </div>;
}
