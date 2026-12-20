import Link from "next/link";
import { redirect } from "next/navigation";
import {AuthForm} from "../../../auth/auth-form";
import "../../../dashboard/dashboard.css";
export default function AdminSignInPage(){if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=admin");return <main className="auth-page"><Link className="auth-brand" href="/">✳ evendia</Link><section className="auth-card"><span>✦</span><div className="dash-eyebrow">PLATFORM ADMINISTRATION</div><h1>Control with<br/><em>care and trust.</em></h1><p>Platform access is individually granted and requires an authenticator app verification after password sign-in.</p><AuthForm mode="sign-in" portal="admin"/><small>Not a platform administrator? <Link href="/access">Choose your Evendia portal</Link></small></section><footer>RESTRICTED PLATFORM ACCESS</footer></main>;}
