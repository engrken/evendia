"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {reviewEventDataRightsRequestAction,type PlatformPrivacyState} from "./actions";
type RequestItem={id:string;platform_status:string;platform_response:string|null};
function ReviewForm({request}:{request:RequestItem}){
 const router=useRouter(),[state,action,pending]=useActionState(reviewEventDataRightsRequestAction,{} as PlatformPrivacyState);
 useEffect(()=>{if(state.message)router.refresh()},[state.message,router]);
 return <form className="platform-privacy-review" action={action}>
  <input type="hidden" name="requestId" value={request.id}/>
  <label>Platform review status<select name="status" defaultValue={request.platform_status==="not_reviewed"?"reviewing":request.platform_status}>
   <option value="reviewing">Under review</option><option value="on_hold">On hold</option><option value="completed">Review completed</option><option value="declined">Not approved</option>
  </select></label>
  <label>Internal review note<textarea name="note" rows={3} minLength={5} maxLength={1500} required placeholder="Record identity checks, scope, legal review, or next steps."/></label>
  <label>Response visible to requester<textarea name="response" rows={3} minLength={5} maxLength={1500} required defaultValue={request.platform_response??""} placeholder="Explain the outcome or next step. This message is visible to the requester."/></label>
  {state.error?<p className="platform-privacy-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="platform-privacy-success" role="status">{state.message}</p>:null}
  <button type="submit" disabled={pending}>{pending?"Saving…":"Save platform review"}</button>
 </form>;
}
export function PlatformPrivacyControls({request}:{request:RequestItem}){
 if(["completed","declined","withdrawn"].includes(request.platform_status))return <p className="platform-privacy-closed">This platform review is closed.</p>;
 return <ReviewForm request={request}/>;
}
