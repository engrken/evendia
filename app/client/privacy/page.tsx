import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {ClientDataRightsManager} from "./client-data-rights-manager";
import "./privacy.css";
type EventOption={id:string;title:string};
type RequestItem={id:string;event_title:string|null;request_type:string;details:string;platform_status:string;platform_response:string|null;created_at:string;updated_at:string};
export default async function ClientPrivacyPage(){
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims(),userId=claims?.claims?.sub;
 if(claimsError||!userId)redirect("/client/sign-in");
 const {data:memberships,error}=await supabase.from("event_client_members").select("event_id").eq("user_id",userId).eq("status","active");
 if(error)throw new Error("Unable to load client event access.");
 const eventIds=[...new Set((memberships??[]).map(row=>row.event_id))];
 if(!eventIds.length)redirect("/client/sign-in");
 const [{data:events},{data,error:requestError}]=await Promise.all([
  supabase.from("events").select("id,title").in("id",eventIds).is("archived_at",null),
  supabase.rpc("get_my_client_data_rights_requests")
 ]);
 if(requestError)throw new Error("Unable to load your privacy request history.");
 const requests=((data as {requests?:RequestItem[]}|null)?.requests??[]);
 return <div className="client-page"><Link className="client-back" href="/client">← Client overview</Link>
  <div className="client-heading"><div className="dash-eyebrow">ACCOUNT AND EVENT PRIVACY</div><h1>Your information,<br/><em>your requests.</em></h1><p>Use this page to make a formal data-rights request about your Evendia client account or an event assigned to you.</p></div>
  <ClientDataRightsManager events={(events??[]) as EventOption[]} requests={requests}/>
 </div>;
}