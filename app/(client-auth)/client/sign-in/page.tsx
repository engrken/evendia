import Link from "next/link";
import { redirect } from "next/navigation";
import {AuthForm} from "../../../auth/auth-form";
import "../../../dashboard/dashboard.css";
export default async function ClientSignInPage({searchParams}:{searchParams:Promise<{next?:string}>}){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=client");
 const params=await searchParams;
 const nextPath=params.next&&/^\/client-invites\/[A-Za-z0-9_-]{43}$/.test(params.next)?params.next:"";
 return <main className="auth-page"><Link className="auth-brand" href="/">✳ evendia</Link><section className="auth-card"><span>♡</span><div className="dash-eyebrow">CLIENT PORTAL</div><h1>Your event,<br/><em>all in one place.</em></h1><p>{nextPath?"Sign in using the verified email address the organizer invited. You'll return to the invitation after sign-in.":"Sign in with the account your event organizer assigned to your event. Client access is limited to those specific events."}</p><AuthForm mode="sign-in" portal="client" nextPath={nextPath}/><small>Looking for another portal? <Link href="/access">Choose your Evendia portal</Link></small></section><footer>PLAN. CELEBRATE. REMEMBER.</footer></main>;
}
