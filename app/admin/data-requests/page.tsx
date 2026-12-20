import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {DataRequestReview} from "../data-request-review";

type AuditEntry={action:string;actor_label:string;note:string|null;created_at:string};
type RequestItem={
  id:string;workspace_id:string;workspace_name:string;status:string;request_reason:string;
  requester_email:string|null;owner_email:string|null;requested_at:string;updated_at:string;
  reviewed_at:string|null;review_note:string|null;closed_at:string|null;history:AuditEntry[];
};
const labels:Record<string,string>={requested:"Submitted",under_review:"Under review",on_hold:"On hold",declined:"Not approved",withdrawn:"Withdrawn",closed:"Case closed"};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}

export default async function AdminDataRequestsPage(){
  const supabase=await createClient();
  const {data,error}=await supabase.rpc("list_platform_workspace_data_requests",{p_limit:100});
  if(error)throw new Error("Unable to load workspace data requests.");
  const requests=((data as {requests?:RequestItem[]}|null)?.requests??[]);
  const open=requests.filter(request=>["requested","under_review","on_hold"].includes(request.status)).length;
  return <div className="admin-page admin-data-requests-page">
    <div className="admin-page-back"><Link href="/admin">← Platform overview</Link><span>PLATFORM / DATA REQUESTS</span></div>
    <div className="dash-eyebrow">PRIVACY AND DATA GOVERNANCE</div>
    <h1>Workspace data <em>requests.</em></h1>
    <p className="admin-intro">Review owner-submitted requests for workspace erasure. This queue can record administrative decisions but does not execute deletion.</p>
    <div className="admin-summary-row"><article><small>Requests returned</small><strong>{requests.length}</strong></article><article><small>Open for review</small><strong>{open}</strong></article><article><small>Closed / withdrawn / declined</small><strong>{requests.filter(request=>!["requested","under_review","on_hold"].includes(request.status)).length}</strong></article></div>
    <div className="admin-data-request-safety"><strong>Deletion remains disabled.</strong><p>Before any future erasure, the platform must have an approved retention schedule, verified identity and authority, export and audit procedures, legal-hold checks, and a rehearsed recovery process. Marking a request “closed” here only closes the review case; it does not delete the workspace or records.</p></div>
    {requests.length?<div className="admin-data-request-list">{requests.map(request=><article key={request.id}>
      <header><div><span className="admin-data-request-status">{labels[request.status]??request.status}</span><h2>{request.workspace_name}</h2><small>Owner: {request.owner_email??"No current owner email"} · Submitted by: {request.requester_email??"Unknown account"}</small></div><time>{date(request.requested_at)}</time></header>
      <div className="admin-data-request-reason"><strong>Owner's reason</strong><p>{request.request_reason}</p></div>
      {request.review_note?<div className="admin-data-request-note"><strong>Latest platform note</strong><p>{request.review_note}</p></div>:null}
      <details className="admin-data-request-history"><summary>Audit history ({request.history?.length??0})</summary>
        {(request.history??[]).map((entry,index)=><div key={index}><strong>{labels[entry.action]??entry.action}</strong><small>{entry.actor_label} · {date(entry.created_at)}</small><p>{entry.note??"No additional note."}</p></div>)}
      </details>
      <DataRequestReview requestId={request.id} status={request.status}/>
    </article>)}</div>:<div className="admin-empty-state"><strong>No workspace-erasure requests yet.</strong><p>Owner-submitted requests will appear here and require platform administrator AAL2 verification for every review operation.</p></div>}
  </div>;
}
