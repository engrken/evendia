import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "../auth-form";
export default function SignUpPage() {
  if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore");
  const enabled = process.env.EVENDIA_AUTH_SIGNUP_ENABLED === "true";
  return <main className="auth-page">
    <Link className="auth-brand" href="/">✳ evendia</Link>
    <section className="auth-card"><span>✳</span><div className="dash-eyebrow">A SPACE FOR YOUR CELEBRATION</div>
      <h1>Make room for<br/><em>what matters.</em></h1>
      {enabled ? <>
        <p>Create your organizer account. Email verification is required before account access is granted.</p>
        <AuthForm mode="sign-up"/>
      </> : <>
        <p>Secure account creation is being prepared. Registration will open after production email delivery and callback settings are verified.</p>
        <div className="auth-status">● Registration is temporarily closed</div>
      </>}
      <small>Already have an account? <Link href="/auth/sign-in">Sign in</Link></small>
    </section><footer>PLAN. CELEBRATE. REMEMBER.</footer>
  </main>;
}
