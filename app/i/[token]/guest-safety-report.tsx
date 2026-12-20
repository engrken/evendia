"use client";
import {useActionState} from "react";
import {submitGuestSafetyReportAction,type GuestSafetyReportState} from "./actions";
import styles from "./invitation.module.css";
export function GuestSafetyReportForm({token}:{token:string}){
 const [state,action,pending]=useActionState(submitGuestSafetyReportAction,{} as GuestSafetyReportState);
 return <details className={styles.safetyReport}>
  <summary>Report a concern privately</summary>
  <p>Your private invitation verifies that you are an invited guest. Reports go to Evendia's platform team, not the event host. The invitation is also used to limit repeated submissions.</p>
  <form action={action} className={styles.safetyReportForm}>
   <input type="hidden" name="token" value={token}/>
   <div className={styles.safetyHoneypot} aria-hidden="true"><label>Leave this field blank<input name="website" type="text" tabIndex={-1} autoComplete="off"/></label></div>
   <label>Concern category<select name="category" defaultValue="privacy_concern" required>
    <option value="privacy_concern">Privacy concern</option><option value="harassment_safety">Harassment or safety concern</option>
    <option value="misleading_information">Misleading event information</option><option value="invitation_misuse">Invitation misuse</option><option value="other">Other concern</option>
   </select></label>
   <label>What should Evendia review?<textarea name="details" rows={4} minLength={15} maxLength={2000} required placeholder="Describe what happened or what seems concerning. Please do not include passwords or payment details."/></label>
   {state.error?<p className={styles.safetyReportError} role="alert">{state.error}</p>:null}
   {state.message?<p className={styles.safetyReportSuccess} role="status">{state.message}</p>:null}
   <button type="submit" disabled={pending}>{pending?"Submitting…":"Send private report"}</button>
  </form>
 </details>;
}
