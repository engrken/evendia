"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {requestWorkspaceErasureAction,withdrawWorkspaceErasureAction,type DataRequestActionState} from "./actions";

type DataRequest={
  id:string;status:string;request_reason:string;requested_at:string;updated_at:string;
  reviewed_at:string|null;review_note:string|null;closed_at:string|null;
};
const labels:Record<string,string>={
  requested:"Submitted",under_review:"Under review",on_hold:"On hold",
  declined:"Not approved",withdrawn:"Withdrawn",closed:"Case closed"
};
const active=["requested","under_review","on_hold"];
function formatDate(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}

function RequestForm({workspaceId}:{workspaceId:string}){
  const router=useRouter();
  const [state,action,pending]=useActionState(requestWorkspaceErasureAction.bind(null,workspaceId),{} as DataRequestActionState);
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form className="data-request-form" action={action}>
    <label htmlFor="erasure-reason">Why are you requesting workspace erasure?</label>
    <textarea id="erasure-reason" name="reason" rows={5} minLength={10} maxLength={1000} required placeholder="Explain why the workspace and its associated records should be reviewed for erasure."/>
    {state.error?<p className="data-request-error" role="alert">{state.error}</p>:null}
    {state.message?<p className="data-request-success" role="status">{state.message}</p>:null}
    <div className="data-request-warning"><strong>Submitting this request does not delete anything.</strong><p>The platform team will review ownership, exports, legal retention requirements, audit records, and recovery safeguards. Any actual deletion would require a separate approved process.</p></div>
    <button type="submit" className="dash-button" disabled={pending}>{pending?"Submitting…":"Submit erasure request →"}</button>
  </form>;
}

function WithdrawForm({workspaceId,requestId}:{workspaceId:string;requestId:string}){
  const router=useRouter();
  const [state,action,pending]=useActionState(withdrawWorkspaceErasureAction.bind(null,workspaceId),{} as DataRequestActionState);
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form className="data-request-withdraw" action={action}>
    <input type="hidden" name="requestId" value={requestId}/>
    {state.error?<p className="data-request-error" role="alert">{state.error}</p>:null}
    {state.message?<p className="data-request-success" role="status">{state.message}</p>:null}
    <button type="submit" className="dash-outline-button" disabled={pending}>{pending?"Withdrawing…":"Withdraw request"}</button>
  </form>;
}

export function DataRequestManager({workspaceId,requests}:{workspaceId:string;requests:DataRequest[]}){
  const openRequest=requests.find(request=>active.includes(request.status));
  return <div className="data-request-layout">
    <section className="data-request-panel">
      <div className="dash-eyebrow">WORKSPACE DATA GOVERNANCE</div>
      <h2>Request workspace erasure</h2>
      <p>Only the workspace owner can submit this request. This starts a documented review; it does not remove your account or immediately erase event, guest, invitation, website, business-verification, audit, or backup records.</p>
      {openRequest?<div className="data-request-open">
        <div><span className="data-request-status">{labels[openRequest.status]??openRequest.status}</span><small>Submitted {formatDate(openRequest.requested_at)}</small></div>
        <p>{openRequest.request_reason}</p>
        {openRequest.review_note?<blockquote><strong>Platform review note</strong><br/>{openRequest.review_note}</blockquote>:null}
        <WithdrawForm workspaceId={workspaceId} requestId={openRequest.id}/>
      </div>:<RequestForm workspaceId={workspaceId}/>}
    </section>
    <aside className="data-request-side">
      <div className="dash-eyebrow">WHAT HAPPENS NEXT</div>
      <ol>
        <li><strong>Owner request</strong><span>Your reason and timestamp are recorded.</span></li>
        <li><strong>Platform review</strong><span>An authorized administrator checks identity, ownership, data exports, legal holds, and recovery considerations.</span></li>
        <li><strong>Decision recorded</strong><span>The request may be reviewed, placed on hold, declined, closed, or withdrawn.</span></li>
        <li><strong>Separate erasure procedure</strong><span>No actual erasure can occur until a separately approved retention and deletion procedure exists.</span></li>
      </ol>
      <div className="data-request-retention"><strong>Reversible archive remains available</strong><p>Event archival hides events from active views and can be reversed. It is not a workspace deletion or erasure process.</p></div>
    </aside>
    <section className="data-request-history">
      <div className="section-heading-row"><div><span className="dash-eyebrow">AUDITABLE HISTORY</span><h2>Previous requests</h2></div></div>
      {requests.length?<div className="data-request-history-list">{requests.map(request=><article key={request.id}>
        <div className="data-request-history-heading"><strong>{labels[request.status]??request.status}</strong><small>{formatDate(request.requested_at)}</small></div>
        <p>{request.request_reason}</p>
        {request.review_note?<blockquote><strong>Platform note</strong><br/>{request.review_note}</blockquote>:null}
        {request.closed_at?<small>Case closed {formatDate(request.closed_at)} · Closure does not itself delete data.</small>:null}
      </article>)}</div>:<div className="data-request-empty">No workspace-erasure requests have been submitted.</div>}
    </section>
  </div>;
}
