import Link from "next/link";
import { AuthForm } from "../auth-form";
export default function SignInPage() {
  return <main className="auth-page">
    <Link className="auth-brand" href="/">✳ evendia</Link>
    <section className="auth-card"><span>✧</span><div className="dash-eyebrow">WELCOME BACK</div>
      <h1>Your plans are<br/><em>waiting for you.</em></h1>
      <p>Sign in to open your private Evendia organizer workspace.</p>
      <AuthForm mode="sign-in"/>
      <small>New to Evendia? <Link href="/auth/sign-up">Learn about registration</Link></small>
    </section><footer>PLAN. CELEBRATE. REMEMBER.</footer>
  </main>;
}
