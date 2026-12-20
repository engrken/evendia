"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {updateGuestSafetyReportAction,type GuestSafetyReportAdminState} from "./actions";
export function GuestSafetyReportControls({reportId,status,priority}:{reportId:string;status:string;priority:string}){
 const router=useRouter();
 const [state,action,pending]=useActionState(updateGuestSafetyReportAction.bind(null,reportId),{} as GuestSafetyReportAdminState);
 useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
 return <form className="admin-support-form" action={action}>
  <div className="dash-eyebrow">PLATFORM REVIEW</div><h2>Review outcome</h2>
  <label>Status<select name="status" defaultValue={status}>
   <option value="new">New</option><option value="reviewing">Reviewing</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option>
  </select></label>
  <label>Priority<select name="priority" defaultValue={priority}>
   <option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
  </select></label>
  <label>Internal review note<textarea name="note" rows={4} minLength={5} maxLength={1500} required placeholder="Record what was reviewed and why this status or priority is appropriate."/></label>
  {state.error?<p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="auth-feedback auth-feedback-success" role="status">{state.message}</p>:null}
  <button className="dash-outline-button" type="submit" disabled={pending}>{pending?"Saving…":"Save review →"}</button>
  <p className="admin-report-boundary">This review does not automatically suspend an account, hide an event, or notify the host.</p>
 </form>;
}
