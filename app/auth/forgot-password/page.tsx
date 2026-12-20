import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "../auth-form";
export default function ForgotPasswordPage() {
  if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore");
  const emailEnabled = process.env.EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED === "true";
  return <main className="auth-page">
    <Link className="auth-brand" href="/">✳ evendia</Link>
    <section className="auth-card"><span>✧</span><div className="dash-eyebrow">ACCOUNT RECOVERY</div>
      <h1>Let's get you<br/><em>back in.</em></h1>
      {emailEnabled
        ? <p>Enter the email address associated with your organizer account. We'll send a reset link when an account matches.</p>
        : <p>Email-based password recovery is temporarily unavailable while outbound email remains disabled. No reset email will be sent from this page.</p>}
      <AuthForm mode="forgot"/>
      <small><Link href="/auth/sign-in">Return to sign in</Link></small>
    </section><footer>PLAN. CELEBRATE. REMEMBER.</footer>
  </main>;
}
