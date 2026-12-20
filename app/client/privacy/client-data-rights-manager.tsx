"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {submitClientDataRightsRequestAction,withdrawClientDataRightsRequestAction,type ClientPrivacyState} from "./actions";
type EventOption={id:string;title:string};
type RequestItem={id:string;event_title:string|null;request_type:string;details:string;platform_status:string;platform_response:string|null;created_at:string;updated_at:string};
const labels:Record<string,string>={access:"Access / copy",rectification:"Correction",erasure:"Erasure",restriction:"Restriction",objection:"Objection",portability:"Portability",other:"Other"};
const statuses:Record<string,string>={not_reviewed:"Submitted",reviewing:"Under review",on_hold:"On hold",completed:"Response provided",declined:"Not approved",withdrawn:"Withdrawn"};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}
function SubmitForm({events}:{events:EventOption[]}){
 const router=useRouter(),[state,action,pending]=useActionState(submitClientDataRightsRequestAction,{} as ClientPrivacyState);
 useEffect(()=>{if(state.message)router.refresh()},[state.message,router]);
 return <form className="client-privacy-form" action={action}>
  <label>Related event (optional)<select name="eventId" defaultValue=""><option value="">Account-level request</option>{events.map(event=><option value={event.id} key={event.id}>{event.title}</option>)}</select></label>
  <label>Request type<select name="requestType" defaultValue="access" required>
   <option value="access">Access / copy of my information</option><option value="rectification">Correct inaccurate information</option><option value="erasure">Request erasure</option><option value="restriction">Restrict certain processing</option><option value="objection">Object to certain processing</option><option value="portability">Data portability</option><option value="other">Other privacy request</option>
  </select></label>
  <label>Details (15–2,000 characters)<textarea name="details" rows={4} minLength={15} maxLength={2000} required placeholder="Describe the information or action you are requesting."/></label>
  {state.error?<p className="client-privacy-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="client-privacy-success" role="status">{state.message}</p>:null}
  <p className="client-privacy-note">Your request is reviewed by Evendia. Submission does not automatically disclose or delete information. We may need to verify your identity or clarify the scope before taking action.</p>
  <button type="submit" disabled={pending}>{pending?"Submitting…":"Submit privacy request"}</button>
 </form>;
}
function WithdrawForm({requestId}:{requestId:string}){
 const router=useRouter(),[state,action,pending]=useActionState(withdrawClientDataRightsRequestAction,{} as ClientPrivacyState);
 useEffect(()=>{if(state.message)router.refresh()},[state.message,router]);
 return <form className="client-privacy-withdraw" action={action}><input type="hidden" name="requestId" value={requestId}/>
  {state.error?<p className="client-privacy-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="client-privacy-success" role="status">{state.message}</p>:null}
  <button type="submit" disabled={pending}>{pending?"Withdrawing…":"Withdraw request"}</button>
 </form>;
}
export function ClientDataRightsManager({events,requests}:{events:EventOption[];requests:RequestItem[]}){
 const active=requests.some(r=>["not_reviewed","reviewing","on_hold"].includes(r.platform_status));
 return <div className="client-privacy-grid">
  <section className="client-panel"><div className="client-event-kicker">YOUR PRIVACY RIGHTS</div><h2>Submit a data request</h2><p>Request access, correction, erasure, restriction, objection, or portability for account or event-related personal information handled by Evendia.</p>
   {active?<div className="client-privacy-open">You already have an open privacy request. Review it below before submitting another one.</div>:<SubmitForm events={events}/>}
  </section>
  <section className="client-panel client-privacy-history"><div className="client-event-kicker">REQUEST HISTORY</div><h2>Your requests</h2>
   {requests.length?<div className="client-privacy-list">{requests.map(request=><article key={request.id}><div><strong>{labels[request.request_type]??request.request_type}</strong><span>{statuses[request.platform_status]??request.platform_status}</span></div><small>{request.event_title??"Account-level"} · {date(request.created_at)}</small><p>{request.details}</p>{request.platform_response?<blockquote>{request.platform_response}</blockquote>:null}{["not_reviewed","reviewing","on_hold"].includes(request.platform_status)?<WithdrawForm requestId={request.id}/>:null}</article>)}</div>:<div className="client-empty"><span>✧</span><p>You have not submitted any privacy requests.</p></div>}
  </section>
 </div>;
}
