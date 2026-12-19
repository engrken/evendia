
import Link from "next/link";

export default function SignInPage() {
  return <main className="auth-page"><Link className="auth-brand" href="/">✳ evendia</Link><section className="auth-card"><span>✧</span><div className="dash-eyebrow">WELCOME BACK</div><h1>Your plans are<br/><em>waiting for you.</em></h1><p>Secure organizer accounts are being connected. Sign-in is not enabled yet, so please do not enter account credentials on this page.</p><div className="auth-status">● Account access is not active</div><Link className="dash-button" href="/dashboard">Explore the organizer preview →</Link><small>New to Evendia? <Link href="/auth/sign-up">Learn about getting started</Link></small></section><footer>PLAN. CELEBRATE. REMEMBER.</footer></main>;
}
