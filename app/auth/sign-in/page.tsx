import Link from "next/link";
import { redirect } from "next/navigation";
import {AuthForm} from "../auth-form";
export default async function SignInPage({searchParams}:{searchParams:Promise<{next?:string}>}){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=organizer");
 const query=await searchParams;
 const nextPath=typeof query.next==="string"&&query.next.startsWith("/workspace-invites/")&&/^[A-Za-z0-9_-]{43}$/.test(query.next.slice("/workspace-invites/".length))?query.next:"";
 return <main className="auth-page"><Link className="auth-brand" href="/">✳ evendia</Link><section className="auth-card"><span>✧</span><div className="dash-eyebrow">ORGANIZER WORKSPACE</div><h1>Your plans are<br/><em>waiting for you.</em></h1><p>Sign in to open your private Evendia organizer workspace.</p><AuthForm mode="sign-in" portal="organizer" nextPath={nextPath}/><small>Need another portal? <Link href="/access">Choose your Evendia portal</Link></small></section><footer>PLAN. CELEBRATE. REMEMBER.</footer></main>;
}
