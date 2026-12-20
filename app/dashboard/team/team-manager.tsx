"use client";
import {useActionState,useState} from "react";
import {createWorkspaceInviteAction,revokeWorkspaceInviteAction,updateWorkspaceMemberRoleAction,removeWorkspaceMemberAction,createWorkspaceOwnershipTransferAction,cancelWorkspaceOwnershipTransferAction,type TeamActionState} from "./actions";
type Member={user_id:string;email:string|null;display_name:string|null;role:string;joined_at:string};
type Invite={id:string;email:string;role:string;created_at:string;expires_at:string};
type Transfer={id:string;target_user_id:string;target_email:string|null;target_display_name:string|null;requested_at:string;expires_at:string};
const roles=["planner","editor","viewer"] as const;
const date=(value:string)=>new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
export function WorkspaceTeamManager({workspaceId,workspaceName,workspaceRole,members,invites,pendingTransfer}:{workspaceId:string;workspaceName:string;workspaceRole:string;members:Member[];invites:Invite[];pendingTransfer:Transfer|null}){
 const [state,formAction,pending]=useActionState(createWorkspaceInviteAction.bind(null,workspaceId),{} as TeamActionState);
 const [transferState,transferAction,transferPending]=useActionState(createWorkspaceOwnershipTransferAction.bind(null,workspaceId),{} as TeamActionState);
 const [copyMessage,setCopyMessage]=useState("");
 async function copyLink(){if(!state.inviteLink)return;try{await navigator.clipboard.writeText(state.inviteLink);setCopyMessage("Copied. Share this link privately.");}catch{setCopyMessage("Copy was blocked. Select and copy the link above.");}}
 const transferCandidates=members.filter(member=>member.role!=="owner");
 return <div className="team-manager">
  <section className="client-access-card">
   <div className="dash-eyebrow">INVITE A TEAM MEMBER</div><h2>Build your planning team.</h2>
   <p>Give each person the minimum access they need. Workspace invitations do not create accounts or send email.</p>
   <form className="client-access-form" action={formAction}>
    <label htmlFor="team-invite-email">Verified account email</label><input id="team-invite-email" name="email" type="email" maxLength={254} placeholder="teammate@example.com" required/>
    <label htmlFor="team-invite-role">Workspace role</label><select id="team-invite-role" name="role" defaultValue="viewer"><option value="planner">Planner — manage planning and event details</option><option value="editor">Editor — manage event content and guest workflows</option><option value="viewer">Viewer — read-only workspace access</option></select>
    {state.error?<p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p>:null}
    <button className="dash-button" type="submit" disabled={pending}>{pending?"Creating link…":"Create invitation link →"}</button>
   </form>
   {state.inviteLink?<div className="client-invite-share" aria-live="polite"><strong>Invitation link created for {state.email}.</strong><p>Role: {state.role}. Expires {state.expiresAt?date(state.expiresAt):"in 30 days"}. This secret link is displayed once; creating another link for the same email replaces it.</p><input aria-label="Workspace invitation link" readOnly value={state.inviteLink} onFocus={e=>e.currentTarget.select()}/><button className="dash-outline-button" type="button" onClick={()=>void copyLink()}>Copy invitation link</button>{copyMessage?<p role="status">{copyMessage}</p>:null}</div>:null}
   <div className="client-access-note"><strong>Manual sharing only.</strong><span>Send the link through a private channel. Evendia does not send email, create accounts, or enable public registration.</span></div>
  </section>
  {workspaceRole==="owner"?<section className="workspace-transfer-card">
   <div className="dash-eyebrow">OWNERSHIP ADMINISTRATION</div><h2>Transfer workspace ownership.</h2>
   <p>Only the current owner can start a handover. The selected existing member must explicitly accept within seven days. On acceptance, that person becomes the owner and you become an admin.</p>
   {pendingTransfer?<div className="workspace-transfer-pending"><strong>Awaiting {pendingTransfer.target_display_name||pendingTransfer.target_email||"the selected member"}</strong><small>{pendingTransfer.target_email||"Member account"} · Expires {date(pendingTransfer.expires_at)}</small><form action={cancelWorkspaceOwnershipTransferAction.bind(null,workspaceId)}><input type="hidden" name="transferId" value={pendingTransfer.id}/><button className="client-revoke-button" type="submit">Cancel ownership offer</button></form></div>:
    transferCandidates.length?<form className="workspace-transfer-form" action={transferAction}><label htmlFor="ownership-transfer-target">New workspace owner</label><select id="ownership-transfer-target" name="targetUserId" defaultValue="" required><option value="" disabled>Select an existing workspace member</option>{transferCandidates.map(member=><option key={member.user_id} value={member.user_id}>{member.display_name||member.email||"Workspace member"} · {member.role}</option>)}</select>{transferState.error?<p className="auth-feedback auth-feedback-error" role="alert">{transferState.error}</p>:null}{transferState.message?<p className="auth-feedback auth-feedback-success" role="status">{transferState.message} {transferState.transferExpiresAt?"Expires "+date(transferState.transferExpiresAt)+".":""}</p>:null}<button className="dash-outline-button" type="submit" disabled={transferPending||!!transferState.message}>{transferPending?"Creating offer…":"Propose ownership transfer →"}</button></form>:<p className="client-access-empty">Invite and onboard another member before transferring ownership.</p>}
  </section>:null}
  <section className="client-access-card"><div className="client-access-list-heading"><div><div className="dash-eyebrow">WORKSPACE ROSTER</div><h2>{workspaceName} team</h2></div><span>{members.length}</span></div>
   {members.length?<div className="client-access-list">{members.map(member=><article key={member.user_id}><div><strong>{member.display_name||member.email||"Workspace member"}</strong><small>{member.email||"Email unavailable"} · Joined {date(member.joined_at)}</small><span className="team-role">{member.role}</span></div>
    {roles.includes(member.role as typeof roles[number])?<div className="team-member-actions"><form action={updateWorkspaceMemberRoleAction.bind(null,workspaceId,member.user_id)}><select aria-label={"Role for "+(member.email||"member")} name="role" defaultValue={member.role}>{roles.map(role=><option key={role} value={role}>{role}</option>)}</select><button className="dash-outline-button" type="submit">Save role</button></form><form action={removeWorkspaceMemberAction.bind(null,workspaceId,member.user_id)}><button className="client-revoke-button" type="submit">Remove</button></form></div>:<span className="team-protected-role">Protected role</span>}
   </article>)}</div>:<p className="client-access-empty">No workspace members are available.</p>}
   <p className="team-note">Owner and admin memberships are protected from ordinary role edits. Ownership changes use a separate acceptance workflow.</p>
  </section>
  <section className="client-access-card"><div className="client-access-list-heading"><div><div className="dash-eyebrow">AWAITING ACCEPTANCE</div><h2>Pending invitations</h2></div><span>{invites.length}</span></div>
   {invites.length?<div className="client-access-list">{invites.map(invite=><article key={invite.id}><div><strong>{invite.email}</strong><small>{invite.role} · Expires {date(invite.expires_at)}</small></div><form action={revokeWorkspaceInviteAction.bind(null,workspaceId,invite.id)}><button className="client-revoke-button" type="submit">Revoke link</button></form></article>)}</div>:<p className="client-access-empty">No pending invitations.</p>}
  </section>
 </div>;
}
