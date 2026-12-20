"use client";
import {useActionState,useState} from "react";
import {createClientInviteAction,revokeClientAccessAction,revokeClientInviteAction,type ClientInviteState} from "./actions";

type Member={user_id:string;email:string|null;granted_at:string};
type PendingInvite={id:string;email:string;created_at:string;expires_at:string};
export function ClientAccessManager({eventId,members,invites}:{eventId:string;members:Member[];invites:PendingInvite[]}){
 const [state,formAction,pending]=useActionState(createClientInviteAction.bind(null,eventId),{} as ClientInviteState);
 const [copyState,setCopyState]=useState("");
 async function copyLink(){
  if(!state.inviteLink)return;
  try{await navigator.clipboard.writeText(state.inviteLink);setCopyState("Copied. Share this link privately with the invited client.");}
  catch{setCopyState("Copy was blocked by this browser. Select and copy the link above.");}
 }
 const date=(value:string)=>new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
 return <div className="client-access-manager">
  <section className="client-access-card">
   <div className="dash-eyebrow">INVITE AN EVENT CLIENT</div>
   <h2>Share this event with your client.</h2>
   <p>Enter the client's email address. Evendia will create a private invitation link for you to copy and share manually. The client must sign in using that exact verified email address.</p>
   <form className="client-access-form" action={formAction}>
    <label htmlFor="client-invite-email">Client email address</label>
    <input id="client-invite-email" name="email" type="email" autoComplete="off" maxLength={254} placeholder="client@example.com" required/>
    {state.error?<p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p>:null}
    <button className="dash-button" type="submit" disabled={pending}>{pending?"Creating invitation…":"Create invitation link →"}</button>
   </form>
   {state.inviteLink?<div className="client-invite-share" aria-live="polite">
    <strong>Invitation link created for {state.email}.</strong>
    <p>Share the link privately. It expires {state.expiresAt?date(state.expiresAt):"in 30 days"}. This secret link is shown only once; create a new invitation to replace it.</p>
    <input aria-label="New client invitation link" readOnly value={state.inviteLink} onFocus={event=>event.currentTarget.select()}/>
    <button className="dash-outline-button" type="button" onClick={()=>void copyLink()}>Copy invitation link</button>
    {copyState?<p className="client-copy-feedback" role="status">{copyState}</p>:null}
   </div>:null}
   <div className="client-access-note"><strong>Email delivery is not used.</strong><span>Send the copied link through your preferred private channel. Evendia does not send an email or create a client account.</span></div>
  </section>

  <section className="client-access-card">
   <div className="client-access-list-heading"><div><div className="dash-eyebrow">CURRENT EVENT ACCESS</div><h2>Assigned clients</h2></div><span>{members.length}</span></div>
   {members.length?<div className="client-access-list">{members.map(member=><article key={member.user_id}><div><strong>{member.email||"Client account"}</strong><small>Access granted {date(member.granted_at)}</small></div><form action={revokeClientAccessAction.bind(null,eventId,member.user_id)}><button type="submit" className="client-revoke-button">Revoke access</button></form></article>)}</div>:<p className="client-access-empty">No client accounts have accepted an invitation to this event yet.</p>}
  </section>

  <section className="client-access-card">
   <div className="client-access-list-heading"><div><div className="dash-eyebrow">WAITING FOR ACCEPTANCE</div><h2>Pending invitations</h2></div><span>{invites.length}</span></div>
   {invites.length?<div className="client-access-list">{invites.map(invite=><article key={invite.id}><div><strong>{invite.email}</strong><small>Expires {date(invite.expires_at)}</small></div><form action={revokeClientInviteAction.bind(null,eventId,invite.id)}><button type="submit" className="client-revoke-button">Revoke link</button></form></article>)}</div>:<p className="client-access-empty">No pending client invitations.</p>}
  </section>
 </div>;
}
