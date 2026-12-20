"use client";
import {useActionState} from "react";
import {createWorkspaceAction,type WorkspaceCreateState} from "./actions";
export function WorkspaceCreateForm(){
 const [state,action,pending]=useActionState(createWorkspaceAction,{} as WorkspaceCreateState);
 return <form className="event-form workspace-create-form" action={action}>
  <div className="form-intro"><span>✳</span><div><h2>A new workspace</h2><p>Each workspace keeps its own events, team, invitations, and business details separate.</p></div></div>
  <label htmlFor="workspace-name">Workspace name <small>REQUIRED</small></label>
  <input id="workspace-name" name="name" minLength={2} maxLength={120} required placeholder="e.g. Bright Day Events"/>
  {state.error?<p className="form-error" role="alert">{state.error}</p>:null}
  <div className="form-submit"><button className="dash-button" type="submit" disabled={pending}>{pending?"Creating workspace…":"Create workspace →"}</button><small>You will become its initial owner.</small></div>
 </form>;
}
