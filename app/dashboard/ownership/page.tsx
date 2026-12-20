import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {acceptWorkspaceOwnershipTransferAction,declineWorkspaceOwnershipTransferAction} from "./actions";
import "./ownership.css";
type OwnershipOffer={id:string;workspace_id:string;workspace_name:string;from_owner_name:string;from_owner_email:string;requested_at:string;expires_at:string};
const date=(value:string)=>new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
export default async function OwnershipOffersPage({searchParams}:{searchParams:Promise<{status?:string}>}){
 const [{status},supabase]=await Promise.all([searchParams,createClient()]);
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)redirect("/auth/sign-in");
 const {data,error}=await supabase.rpc("list_my_workspace_ownership_transfers");
 if(error)throw new Error("Unable to load ownership offers.");
 const offers=((data as {transfers?:OwnershipOffer[]}|null)?.transfers??[]);
 return <div className="dash-page ownership-page">
  <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>WORKSPACE OWNERSHIP</span></div>
  <div className="client-access-heading"><div className="dash-eyebrow">OWNERSHIP OFFERS</div><h1>Review a workspace <em>handover.</em></h1><p>Ownership transfers must be explicitly accepted by the nominated existing workspace member. Accepting makes you the owner and changes the previous owner to an admin.</p></div>
  {status==="declined"?<p className="auth-feedback auth-feedback-success">The ownership offer was declined.</p>:null}
  {status==="expired"?<p className="auth-feedback auth-feedback-error">That ownership offer has expired. Ask the current owner to create a new request.</p>:null}
  {status==="unavailable"?<p className="auth-feedback auth-feedback-error">That ownership offer is no longer available. Refresh the page or contact the current owner.</p>:null}
  {offers.length?<div className="ownership-offer-list">{offers.map(offer=><article key={offer.id}>
    <div className="dash-eyebrow">OWNERSHIP TRANSFER REQUEST</div><h2>{offer.workspace_name}</h2>
    <p><strong>{offer.from_owner_name}</strong> ({offer.from_owner_email}) has proposed transferring workspace ownership to your account.</p>
    <div className="ownership-offer-meta"><span>Requested {date(offer.requested_at)}</span><span>Expires {date(offer.expires_at)}</span></div>
    <div className="ownership-offer-actions"><form action={acceptWorkspaceOwnershipTransferAction}><input type="hidden" name="transferId" value={offer.id}/><button className="dash-button" type="submit">Accept ownership →</button></form><form action={declineWorkspaceOwnershipTransferAction}><input type="hidden" name="transferId" value={offer.id}/><button className="dash-outline-button" type="submit">Decline offer</button></form></div>
    <p className="ownership-offer-caution">By accepting, you become responsible for workspace administration. The previous owner remains an admin unless a later role change is made.</p>
   </article>)}</div>:<div className="empty-state"><span>✧</span><h3>No ownership offers.</h3><p>When another workspace owner nominates you, the offer will appear here for explicit acceptance.</p><Link className="dash-outline-button" href="/dashboard">Return to your workspace →</Link></div>}
 </div>;
}
