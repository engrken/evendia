import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthForm } from "../auth-form";
export default async function UpdatePasswordPage() {
  if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/auth/sign-in");
  return <main className="auth-page">
    <Link className="auth-brand" href="/">✳ evendia</Link>
    <section className="auth-card"><span>✧</span><div className="dash-eyebrow">SECURE YOUR ACCOUNT</div>
      <h1>Choose a new<br/><em>password.</em></h1>
      <p>Use at least 10 characters and keep your password private.</p>
      <AuthForm mode="update-password"/>
    </section><footer>PLAN. CELEBRATE. REMEMBER.</footer>
  </main>;
}
