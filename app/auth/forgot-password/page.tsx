import Link from "next/link";
import { AuthForm } from "../auth-form";
export default function ForgotPasswordPage() {
  return <main className="auth-page">
    <Link className="auth-brand" href="/">✳ evendia</Link>
    <section className="auth-card"><span>✧</span><div className="dash-eyebrow">ACCOUNT RECOVERY</div>
      <h1>Let's get you<br/><em>back in.</em></h1>
      <p>Enter the email address associated with your organizer account. We'll send a reset link when an account matches.</p>
      <AuthForm mode="forgot"/>
      <small><Link href="/auth/sign-in">Return to sign in</Link></small>
    </section><footer>PLAN. CELEBRATE. REMEMBER.</footer>
  </main>;
}
