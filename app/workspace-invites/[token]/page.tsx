import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {acceptWorkspaceInviteAction} from "@/app/dashboard/team/actions";
import "../../dashboard/dashboard.css";
import "../../dashboard/events/[eventId]/clients/clients.css";
export default async function WorkspaceInvitePage({params,searchParams}:{params:Promise<{token:string}>;searchParams:Promise<{status?:string}>}){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=organizer");
 const {token}=await params,query=await searchParams;if(!/^[A-Za-z0-9_-]{43}$/.test(token))notFound();
 const supabase=await createClient();const {data:preview,error}=await supabase.rpc("preview_workspace_member_invite",{p_token:token});if(error||!preview)notFound();
 const {data:claims}=await supabase.auth.getClaims(),signedIn=Boolean(claims?.claims?.sub);
 const info=preview as {workspace_name:string;invited_role:string;expires_at:string};
 const message=query.status==="email"?"Your signed-in account does not match the invited verified email address. Sign in with the correct account and try again.":query.status==="invalid"?"This invitation is invalid, expired, revoked, or already used. Ask the workspace owner for a new link.":"";
 return <main className="client-invite-page"><section className="client-invite-panel"><Link className="brand" href="/">✳ evendia</Link><div className="dash-eyebrow">PRIVATE WORKSPACE INVITATION</div><h1>You're invited to<br/><em>work together.</em></h1><p>A workspace administrator invited you to collaborate in Evendia.</p><div className="client-invite-summary"><strong>{info.workspace_name}</strong><span>WORKSPACE ROLE · {info.invited_role.toUpperCase()}</span><span>Access begins after you sign in with the matching verified email and accept.</span></div>{message?<p className="auth-feedback auth-feedback-error" role="alert">{message}</p>:null}
 {signedIn?<form action={acceptWorkspaceInviteAction.bind(null,token)}><button className="dash-button" type="submit">Accept workspace invitation →</button></form>:<Link className="dash-button" href={"/auth/sign-in?next="+encodeURIComponent("/workspace-invites/"+token)}>Sign in to accept invitation →</Link>}
 <small>Invitation expires {new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(info.expires_at))}. This link is private and single-use. Evendia does not send email or create an account for you.</small>
 </section></main>;
}
