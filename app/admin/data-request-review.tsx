"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {reviewWorkspaceDataRequestAction,type AdminReviewState} from "./actions";

type Decision="under_review"|"on_hold"|"declined"|"closed";
function ReviewAction({requestId,decision,label}:{requestId:string;decision:Decision;label:string}){
  const router=useRouter();
  const [state,action,pending]=useActionState(reviewWorkspaceDataRequestAction.bind(null,requestId,decision),{} as AdminReviewState);
  useEffect(()=>{if(state.message)router.refresh();},[state.message,router]);
  return <form className="admin-data-request-action" action={action}>
    <label>Administrator note<textarea name="note" rows={2} minLength={5} maxLength={1500} required placeholder="Record the review, hold, decision, or reason for closure."/></label>
    {state.error?<p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p>:null}
    {state.message?<p className="auth-feedback auth-feedback-success" role="status">{state.message}</p>:null}
    <button className="dash-outline-button" type="submit" disabled={pending}>{pending?"Saving…":label}</button>
  </form>;
}
export function DataRequestReview({requestId,status}:{requestId:string;status:string}){
  if(!["requested","under_review","on_hold"].includes(status))return <p className="admin-data-request-closed">This request is no longer open for administrative review.</p>;
  return <div className="admin-data-request-review">
    <ReviewAction requestId={requestId} decision="under_review" label="Mark under review"/>
    <ReviewAction requestId={requestId} decision="on_hold" label="Place on hold"/>
    <ReviewAction requestId={requestId} decision="declined" label="Decline request"/>
    <ReviewAction requestId={requestId} decision="closed" label="Close review case"/>
    <p><strong>Important:</strong> Closing the review case only closes the request workflow. It does not authorize or execute deletion.</p>
  </div>;
}
