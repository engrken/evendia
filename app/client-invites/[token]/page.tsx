import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {acceptClientInviteAction} from "./actions";
import "../../dashboard/dashboard.css";
import "../../dashboard/events/[eventId]/clients/clients.css";
export default async function ClientInviteAcceptancePage({params,searchParams}:{params:Promise<{token:string}>;searchParams:Promise<{status?:string}>}){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=client");
 const {token}=await params,query=await searchParams;
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))notFound();
 const supabase=await createClient();
 const {data:preview,error:previewError}=await supabase.rpc("preview_event_client_invite",{p_token:token});
 if(previewError||!preview)notFound();
 const {data:claims}=await supabase.auth.getClaims(),signedIn=Boolean(claims?.claims?.sub);
 const info=preview as {event_title:string;event_kind:string;event_date:string|null;venue:string|null;expires_at:string};
 const date=info.event_date?new Intl.DateTimeFormat("en",{dateStyle:"long",timeZone:"UTC"}).format(new Date(info.event_date+"T00:00:00Z")):"Date to be confirmed";
 const inviteAction=acceptClientInviteAction.bind(null,token);
 const statusMessage=query.status==="email"?"Your signed-in account does not match the verified email address invited by the organizer. Sign in with the correct email address and try again.":query.status==="invalid"?"This invitation could not be accepted. It may have expired, been revoked, or already been used. Contact your organizer for a new link.":"";
 return <main className="client-invite-page"><section className="client-invite-panel"><Link className="brand" href="/">✳ evendia</Link><div className="dash-eyebrow">PRIVATE CLIENT INVITATION</div><h1>You've been invited to<br/><em>view an event.</em></h1><p>Your organizer has shared a private client view with you. Accepting this invitation gives this account read-only access to the event brief only.</p><div className="client-invite-summary"><strong>{info.event_title}</strong><span>{info.event_kind.replaceAll("_"," ").toUpperCase()} · {date}</span><span>{info.venue||"Venue to be confirmed"}</span></div>
  {statusMessage?<p className="auth-feedback auth-feedback-error" role="alert">{statusMessage}</p>:null}
  {signedIn?<form action={inviteAction}><button type="submit" className="dash-button">Accept client invitation →</button></form>:<Link className="dash-button" href={"/client/sign-in?next="+encodeURIComponent("/client-invites/"+token)}>Sign in to accept invitation →</Link>}
  <small>Use the same verified email address that your organizer invited. The invitation expires {new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(info.expires_at))}. No email is sent by Evendia; your organizer shared this link with you directly.</small>
 </section></main>;
}
