
import Link from "next/link";

export default function SignUpPage() {
  return <main className="auth-page"><Link className="auth-brand" href="/">✳ evendia</Link><section className="auth-card"><span>✳</span><div className="dash-eyebrow">A SPACE FOR YOUR CELEBRATION</div><h1>Make room for<br/><em>what matters.</em></h1><p>Account registration will open once secure authentication and email delivery are configured. No account details are collected on this page.</p><div className="auth-status">● Registration is not active yet</div><Link className="dash-button" href="/dashboard">Explore the organizer preview →</Link><small>Already have an account? <Link href="/auth/sign-in">Sign-in setup status</Link></small></section><footer>PLAN. CELEBRATE. REMEMBER.</footer></main>;
}
