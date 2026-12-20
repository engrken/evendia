import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {NewSupportCaseForm,SupportCaseList,type EventChoice,type SupportCaseSummary} from "@/app/support/support-components";
import "@/app/support/support.css";

export default async function ClientSupportPage(){
  const supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  const userId=claims?.claims?.sub;
  if(claimsError||!userId)return null;
  const {data:memberships}=await supabase.from("event_client_members")
    .select("event_id").eq("user_id",userId).eq("status","active");
  const eventIds=[...new Set((memberships??[]).map(item=>item.event_id))];
  const {data:eventRows}=eventIds.length?await supabase.from("events")
    .select("id,title,workspace_id").in("id",eventIds).is("archived_at",null):{data:[]};
  const eventOptions=(eventRows??[]) as EventChoice[];
  const {data,error}=await supabase.rpc("list_my_support_cases",{p_limit:100});
  if(error)throw new Error("Unable to load your support inbox.");
  const cases=((data as {cases?:SupportCaseSummary[]}|null)?.cases??[]);
  return <div className="client-page support-page">
    <Link className="client-back" href="/client">← Back to your events</Link>
    <div className="support-page-heading"><div><div className="dash-eyebrow">EVENDIA SUPPORT</div><h1>We're here to <em>help.</em></h1><p>Open a private request about your account or an event assigned to you. Your organizer's workspace and guest records remain outside this portal.</p></div></div>
    <div className="support-layout">
      <NewSupportCaseForm workspaceOptions={[]} eventOptions={eventOptions} clientMode={true}/>
      <section className="support-inbox-panel"><div className="dash-eyebrow">YOUR REQUESTS</div><h2>Support inbox</h2><SupportCaseList cases={cases} clientMode={true}/></section>
    </div>
  </div>;
}
