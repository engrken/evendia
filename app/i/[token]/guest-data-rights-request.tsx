"use client";
import {useActionState} from "react";
import {submitGuestDataRightsRequestAction,type GuestSafetyReportState} from "./actions";
import type {GuestRightsRequestItem} from "./live-invitation";
import styles from "./invitation.module.css";
const typeLabels:Record<string,string>={access:"Access / copy",rectification:"Correction",erasure:"Erasure",restriction:"Restriction",objection:"Objection",portability:"Portability",other:"Other"};
const statusLabels:Record<string,string>={new:"Submitted",acknowledged:"Acknowledged",in_progress:"In progress",needs_information:"More information needed",fulfilled:"Response provided",declined:"Not approved"};
export function GuestDataRightsRequestForm({token,requests}:{token:string;requests:GuestRightsRequestItem[]}){
 const [state,action,pending]=useActionState(submitGuestDataRightsRequestAction,{} as GuestSafetyReportState);
 return <details className={styles.safetyReport}>
  <summary>Request access, correction, or removal of your information</summary>
  <p>Use this private form for a request about information connected with this invitation. Your request goes to the event organizer and Evendia's privacy review queue. It does not automatically reveal or delete records.</p>
  {requests.length?<div className={styles.safetyReportForm} aria-label="Privacy request history">
   <strong>Your previous privacy requests</strong>
   {requests.map((item,index)=><article key={index}>
    <strong>{typeLabels[item.request_type]??item.request_type} · {statusLabels[item.organizer_status]??item.organizer_status}</strong>
    <small>Submitted {new Intl.DateTimeFormat("en-PH",{dateStyle:"medium"}).format(new Date(item.created_at))}</small>
    {item.organizer_response?<p>{item.organizer_response}</p>:null}
    {item.platform_response?<p>{item.platform_response}</p>:null}
   </article>)}
  </div>:null}
  <form className={styles.safetyReportForm} action={action}>
   <input type="hidden" name="token" value={token}/>
   <label>What would you like to request?
    <select name="requestType" required defaultValue="access">
     <option value="access">Access / copy of my information</option><option value="rectification">Correct inaccurate information</option><option value="erasure">Request erasure</option><option value="restriction">Restrict certain processing</option><option value="objection">Object to certain processing</option><option value="portability">Data portability</option><option value="other">Other privacy request</option>
    </select>
   </label>
   <label>Details (15–2,000 characters)
    <textarea name="details" rows={4} minLength={15} maxLength={2000} required placeholder="Describe the information or action you are requesting. Avoid adding sensitive information that is not needed."/>
   </label>
   {state.error?<p className={styles.safetyReportError} role="alert">{state.error}</p>:null}
   {state.message?<p className={styles.safetyReportSuccess} role="status">{state.message}</p>:null}
   <button type="submit" disabled={pending}>{pending?"Submitting…":"Submit privacy request"}</button>
  </form>
 </details>;
}
