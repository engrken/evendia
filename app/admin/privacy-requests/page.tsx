import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {PlatformPrivacyControls} from "./platform-request-controls";
import "./privacy-requests.css";
type Audit={actor_type:string;actor_label:string;action:string;old_organizer_status:string|null;new_organizer_status:string|null;old_platform_status:string|null;new_platform_status:string|null;note:string|null;requester_response:string|null;created_at:string};
type RequestItem={id:string;requester_type:string;request_type:string;details:string;workspace_name:string|null;event_title:string|null;guest_name:string|null;requester_email:string|null;organizer_status:string;organizer_note:string|null;organizer_response:string|null;platform_status:string;platform_note:string|null;platform_response:string|null;created_at:string;updated_at:string;audit:Audit[]};
const types:Record<string,string>={access:"Access / copy",rectification:"Correction",erasure:"Erasure",restriction:"Restriction",objection:"Objection",portability:"Portability",other:"Other"};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}
export default async function AdminPrivacyRequestsPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("list_platform_event_data_rights_requests",{p_limit:200});
 if(error)throw new Error("Unable to load data-rights requests.");
 const requests=((data as {requests?:RequestItem[]}|null)?.requests??[]);
 const open=requests.filter(r=>["not_reviewed","reviewing","on_hold"].includes(r.platform_status)).length;
 return <div className="admin-page platform-privacy-page">
  <div className="admin-page-back"><Link href="/admin">← Platform overview</Link><span>PLATFORM / PRIVACY REQUESTS</span></div>
  <div className="dash-eyebrow">PRIVACY AND DATA GOVERNANCE</div><h1>Data rights <em>requests.</em></h1>
  <p className="admin-intro">Platform oversight for guest and client requests. Guest requests are routed to the assigned event workspace for response; client requests are handled by Evendia. All platform review decisions require AAL2 and are audited.</p>
  <div className="admin-summary-row"><article><small>Requests returned</small><strong>{requests.length}</strong></article><article><small>Open platform reviews</small><strong>{open}</strong></article><article><small>Guest requests</small><strong>{requests.filter(r=>r.requester_type==="guest").length}</strong></article></div>
  <div className="platform-privacy-warning"><strong>Non-destructive review only</strong><p>Completing or declining a request records a review decision. It does not export records, disclose guest information, delete accounts, or purge event data. Identity, authority, scope, applicable retention rules, and legal holds must be checked before any substantive response.</p></div>
  {requests.length?<div className="platform-privacy-list">{requests.map(request=><article key={request.id}>
   <header><div><span className="platform-privacy-type">{request.requester_type==="guest"?"INVITATION-VERIFIED GUEST":"AUTHENTICATED CLIENT"}</span><h2>{types[request.request_type]??request.request_type}</h2><small>{request.event_title??"Account-level"} · {request.workspace_name??"No workspace"}</small></div><b>{request.platform_status.replaceAll("_"," ")}</b></header>
   <div className="platform-privacy-details"><strong>{request.guest_name??request.requester_email??"Verified requester"}</strong><p>{request.details}</p><small>Submitted {date(request.created_at)}</small></div>
   {request.requester_type==="guest"&&request.organizer_note?<div className="platform-privacy-note"><strong>Organizer handling note</strong><p>{request.organizer_note}</p></div>:null}
   {request.organizer_response?<div className="platform-privacy-note"><strong>Message to guest from organizer</strong><p>{request.organizer_response}</p></div>:null}
   {request.platform_note?<div className="platform-privacy-note"><strong>Latest platform note</strong><p>{request.platform_note}</p></div>:null}
   {request.platform_response?<div className="platform-privacy-note"><strong>Message sent to requester</strong><p>{request.platform_response}</p></div>:null}
   <details className="platform-privacy-audit"><summary>Audit history ({request.audit?.length??0})</summary>{(request.audit??[]).map((item,index)=><div key={index}><strong>{item.action.replaceAll("_"," ")}</strong><small>{item.actor_type} · {item.actor_label} · {date(item.created_at)}</small><p>{item.note??"No note."}</p>{item.requester_response?<p>Requester response: {item.requester_response}</p>:null}</div>)}</details>
   <PlatformPrivacyControls request={request}/>
  </article>)}</div>:<div className="admin-empty-state"><strong>No guest or client data-rights requests yet.</strong><p>Submitted requests will appear here for platform oversight.</p></div>}
 </div>;
}
