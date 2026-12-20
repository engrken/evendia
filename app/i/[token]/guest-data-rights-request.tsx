"use client";
import {useActionState} from "react";
import {submitGuestDataRightsRequestAction,type GuestSafetyReportState} from "./actions";
import styles from "./invitation.module.css";
export function GuestDataRightsRequestForm({token}:{token:string}){
 const [state,action,pending]=useActionState(submitGuestDataRightsRequestAction,{} as GuestSafetyReportState);
 return <details className={styles.safetyReport}>
  <summary>Request access, correction, or removal of your information</summary>
  <p>Use this private form for a request about information connected with this invitation. Your request goes to the event organizer and Evendia's privacy review queue. It does not automatically reveal or delete records.</p>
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