"use client";
import {useActionState} from "react";
import {grantPlatformAdminAction,revokePlatformAdminAction,type PlatformAdminActionState} from "./actions";
type AdminRecord={user_id:string;email:string|null;email_confirmed_at:string|null;granted_by:string|null;granted_by_email:string|null;created_at:string};
type AuditRecord={id:string;action:string;actor_label:string;target_email:string;reason:string;created_at:string};
const date=(value:string)=>new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
function RevokeAdminForm({admin,currentUserId}:{admin:AdminRecord;currentUserId:string}){
 const [state,action,pending]=useActionState(revokePlatformAdminAction.bind(null,admin.user_id),{} as PlatformAdminActionState);
 if(admin.user_id===currentUserId)return <span className="admin-self-access-note">Your own access can only be revoked by another administrator.</span>;
 return <form className="admin-revoke-form" action={action} onSubmit={event=>{if(!window.confirm("Revoke platform administrator access for "+(admin.email??"this account")+"?"))event.preventDefault();}}>
  <label>Reason for revocation<input name="reason" minLength={5} maxLength={500} required placeholder="e.g. Role change or access no longer required"/></label>
  <button className="admin-danger-button" type="submit" disabled={pending}>{pending?"Revoking…":"Revoke access"}</button>
  {state.error?<p className="admin-action-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="admin-action-message" role="status">{state.message}</p>:null}
 </form>;
}
export function PlatformAdminManager({admins,audit,currentUserId}:{admins:AdminRecord[];audit:AuditRecord[];currentUserId:string}){
 const [state,action,pending]=useActionState(grantPlatformAdminAction,{} as PlatformAdminActionState);
 return <div className="platform-admin-manager">
  <section className="admin-table-card">
   <div className="admin-table-heading"><div><div className="dash-eyebrow">GLOBAL ACCESS</div><h2>Platform administrator roster</h2></div><span>{admins.length} active</span></div>
   <p className="admin-manager-note">Only existing accounts with confirmed email addresses can be granted global access. Grants and revocations require an AAL2 authenticator session and are recorded in the audit trail. Workspace owner/admin roles never grant platform access.</p>
   <div className="platform-admin-roster">{admins.map(admin=><article key={admin.user_id}>
    <div className="platform-admin-identity"><strong>{admin.email??"Email unavailable"}</strong><small>Granted {date(admin.created_at)} · {admin.email_confirmed_at?"Email confirmed":"Email not confirmed"}</small><small>{admin.granted_by_email?"Granted by "+admin.granted_by_email:"Initial trusted database bootstrap"}</small></div>
    <RevokeAdminForm admin={admin} currentUserId={currentUserId}/>
   </article>)}</div>
  </section>
  <section className="admin-table-card platform-admin-grant-card">
   <div className="dash-eyebrow">ADD AN EXISTING ACCOUNT</div><h2>Grant platform access.</h2>
   <p className="admin-manager-note">This does not create an account, send an email, or enable public registration. The target must already exist in Supabase Auth with a confirmed email. They will still need to complete authenticator verification.</p>
   <form className="admin-grant-form" action={action}>
    <label>Confirmed account email<input name="email" type="email" maxLength={254} required placeholder="administrator@example.com"/></label>
    <label>Reason for granting access<textarea name="reason" minLength={5} maxLength={500} rows={3} required placeholder="Describe the platform responsibility and why global access is necessary."/></label>
    <button className="dash-button" type="submit" disabled={pending}>{pending?"Granting…":"Grant platform administrator access →"}</button>
    {state.error?<p className="admin-action-error" role="alert">{state.error}</p>:null}
    {state.message?<p className="admin-action-message" role="status">{state.message}</p>:null}
   </form>
  </section>
  <section className="admin-table-card">
   <div className="admin-table-heading"><div><div className="dash-eyebrow">IMMUTABLE ADMINISTRATION HISTORY</div><h2>Recent access changes</h2></div><span>{audit.length} entries</span></div>
   {audit.length?<div className="admin-audit-list">{audit.map(item=><article key={item.id}><div className="admin-audit-row-heading"><strong>{item.action.replaceAll("_"," ")}</strong><small>{date(item.created_at)}</small></div><p>{item.actor_label} → {item.target_email}</p><small>{item.reason}</small></article>)}</div>:<div className="admin-empty-state"><strong>No access changes recorded.</strong><p>The initial trusted-database bootstrap and all future admin grants or revocations will appear here.</p></div>}
  </section>
 </div>;
}
