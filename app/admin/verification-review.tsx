"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {reviewWorkspaceVerificationAction,type AdminReviewState} from "./actions";
function ReviewForm({workspaceId,decision,label,requiresNote}:{workspaceId:string;decision:"verified"|"needs_information"|"rejected";label:string;requiresNote:boolean}){
 const router=useRouter();
 const [state,action,pending]=useActionState(reviewWorkspaceVerificationAction.bind(null,workspaceId,decision),{} as AdminReviewState);
 useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
 return <form className="admin-review-form" action={action}>
  {requiresNote?<label>Reason / requested changes<textarea name="note" rows={3} minLength={5} maxLength={1200} required placeholder="Explain what is missing or why this submission cannot be approved."/></label>:<input type="hidden" name="note" value="Supporting documents reviewed by authorized platform administrator."/>}
  {state.error?<p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="auth-feedback auth-feedback-success" role="status">{state.message}</p>:null}
  <button className={decision==="verified"?"dash-button":"dash-outline-button"} type="submit" disabled={pending}>{pending?"Saving…":label}</button>
 </form>;
}
export function VerificationReview({workspaceId}:{workspaceId:string}){
 return <div className="admin-review-grid">
  <section><div className="dash-eyebrow">APPROVAL</div><h2>Approve business</h2><p>Use this only after reviewing the submitted registration evidence and checking that the details match.</p><ReviewForm workspaceId={workspaceId} decision="verified" label="Mark as verified →" requiresNote={false}/></section>
  <section><div className="dash-eyebrow">CORRECTION REQUEST</div><h2>Request more information</h2><p>The workspace can update its details and attach replacement or additional documents.</p><ReviewForm workspaceId={workspaceId} decision="needs_information" label="Request changes" requiresNote={true}/></section>
  <section><div className="dash-eyebrow">REVIEW DECISION</div><h2>Decline submission</h2><p>Record a clear reason. The workspace can review the note and submit updated evidence later.</p><ReviewForm workspaceId={workspaceId} decision="rejected" label="Mark not approved" requiresNote={true}/></section>
 </div>;
}
