"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {adminReplyToSupportCaseAction,updateSupportCaseAction} from "./actions";
import type {SupportActionState} from "@/app/support/actions";

export function AdminSupportControls({caseId,status,priority}:{caseId:string;status:string;priority:string}){
  const router=useRouter();
  const [replyState,replyAction,replyPending]=useActionState(adminReplyToSupportCaseAction.bind(null,caseId),{} as SupportActionState);
  const [updateState,updateAction,updatePending]=useActionState(updateSupportCaseAction.bind(null,caseId),{} as SupportActionState);
  useEffect(()=>{if(replyState.message||updateState.message)router.refresh();},[replyState.message,updateState.message,router]);
  return <div className="admin-support-controls">
    <form className="admin-support-form" action={replyAction}>
      <div className="dash-eyebrow">RESPONSE</div><h2>Reply to requester</h2>
      <textarea name="body" rows={5} maxLength={4000} required placeholder="Write an update or ask for more information."/>
      <label className="admin-support-internal"><input type="checkbox" name="internal" value="yes"/> Save as internal note (not visible to requester)</label>
      {replyState.error?<p className="auth-feedback auth-feedback-error" role="alert">{replyState.error}</p>:null}
      {replyState.message?<p className="auth-feedback auth-feedback-success" role="status">{replyState.message}</p>:null}
      <button className="dash-button" type="submit" disabled={replyPending}>{replyPending?"Saving…":"Save response →"}</button>
    </form>
    <form className="admin-support-form" action={updateAction}>
      <div className="dash-eyebrow">TRIAGE AND MODERATION</div><h2>Case status</h2>
      <label>Status<select name="status" defaultValue={status}>
        <option value="open">Open</option><option value="in_progress">In progress</option><option value="waiting_on_requester">Waiting on requester</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
      </select></label>
      <label>Priority<select name="priority" defaultValue={priority}>
        <option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
      </select></label>
      <label>Internal review note<textarea name="note" rows={3} minLength={5} maxLength={1500} required placeholder="Record the reason for changing the status or priority."/></label>
      {updateState.error?<p className="auth-feedback auth-feedback-error" role="alert">{updateState.error}</p>:null}
      {updateState.message?<p className="auth-feedback auth-feedback-success" role="status">{updateState.message}</p>:null}
      <button className="dash-outline-button" type="submit" disabled={updatePending}>{updatePending?"Updating…":"Update case →"}</button>
    </form>
  </div>;
}
