import Link from "next/link";
import {AuthForm} from "../../../auth/auth-form";
import "../../../dashboard/dashboard.css";
export default function ClientSignInPage(){return <main className="auth-page"><Link className="auth-brand" href="/">✳ evendia</Link><section className="auth-card"><span>♡</span><div className="dash-eyebrow">CLIENT PORTAL</div><h1>Your event,<br/><em>all in one place.</em></h1><p>Sign in with the account your event organizer assigned to your event. Client access is limited to those specific events.</p><AuthForm mode="sign-in" portal="client"/><small>Looking for another portal? <Link href="/access">Choose your Evendia portal</Link></small></section><footer>PLAN. CELEBRATE. REMEMBER.</footer></main>;}
