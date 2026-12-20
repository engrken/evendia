"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {updateGuestDataRightsRequestAction,type GuestRequestReviewState} from "./actions";
type Item={id:string;event_id:string;event_title:string;guest_name:string;request_type:string;details:string;organizer_status:string;organizer_note:string|null;organizer_response?:string|null;created_at:string;updated_at:string};
const types:Record<string,string>={access:"Access / copy",rectification:"Correction",erasure:"Erasure",restriction:"Restriction",objection:"Objection",portability:"Portability",other:"Other"};
const statuses:Record<string,string>={new:"New",acknowledged:"Acknowledged",in_progress:"In progress",needs_information:"Needs information",fulfilled:"Response provided",declined:"Declined"};
function date(v:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(v));}
function ReviewForm({item}:{item:Item}){
 const router=useRouter(),[state,action,pending]=useActionState(updateGuestDataRightsRequestAction,{} as GuestRequestReviewState);
 useEffect(()=>{if(state.message)router.refresh()},[state.message,router]);
 return <form className="guest-rights-review" action={action}>
  <input type="hidden" name="requestId" value={item.id}/>
  <label>Response status<select name="status" defaultValue={item.organizer_status==="new"?"acknowledged":item.organizer_status}>
   <option value="acknowledged">Acknowledge request</option><option value="in_progress">In progress</option><option value="needs_information">Need more information</option><option value="fulfilled">Mark response fulfilled</option><option value="declined">Decline with explanation</option>
  </select></label>
  <label>Internal handling note<textarea name="note" rows={3} minLength={5} maxLength={1000} required defaultValue={item.organizer_note??""} placeholder="Record verification, scope, action, or reason. Do not paste unnecessary personal information."/></label>
  <label>Response visible to the guest<textarea name="response" rows={3} minLength={5} maxLength={1500} required defaultValue={item.organizer_response??""} placeholder="Explain the response or next step in language the guest can understand."/></label>
  {state.error?<p className="guest-rights-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="guest-rights-success" role="status">{state.message}</p>:null}
  <button type="submit" disabled={pending}>{pending?"Saving…":"Save response"}</button>
 </form>;
}
export function GuestRequestManager({requests}:{requests:Item[]}){
 return requests.length?<div className="guest-rights-list">{requests.map(item=><article key={item.id}>
  <header><div><span>{types[item.request_type]??item.request_type}</span><h2>{item.guest_name||"Invited guest"}</h2><small>{item.event_title} · {date(item.created_at)}</small></div><b>{statuses[item.organizer_status]??item.organizer_status}</b></header>
  <p>{item.details}</p>{item.organizer_note?<blockquote>Internal note: {item.organizer_note}</blockquote>:null}
  <ReviewForm item={item}/>
 </article>)}</div>:<div className="guest-rights-empty"><strong>No guest privacy requests.</strong><p>Requests submitted through valid private invitations will appear here.</p></div>;
}
