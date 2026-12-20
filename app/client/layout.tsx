import type {ReactNode} from "react";
import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {signOutClientAction} from "@/app/auth/actions";
import "./client.css";
export default async function ClientLayout({children}:Readonly<{children:ReactNode}>){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=client");
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims(),userId=claims?.claims?.sub;
 if(claimsError||!userId)redirect("/client/sign-in");
 const {data:memberships,error:membershipError}=await supabase.from("event_client_members").select("event_id").eq("user_id",userId).eq("status","active").limit(1);
 if(membershipError||!memberships?.length)redirect("/client/sign-in");
 const label=typeof claims.claims.email==="string"?claims.claims.email:"Client account";
 return <div className="client-shell"><header className="client-topbar"><Link className="client-brand" href="/">✳ evendia <span>CLIENT</span></Link><Link className="client-support-link" href="/client/privacy">Privacy</Link><Link className="client-support-link" href="/client/support">Support</Link><div className="client-account"><span>{label}</span><form action={signOutClientAction}><button type="submit">Sign out</button></form></div></header><main className="client-main">{children}</main><footer className="client-footer">Your access is limited to the event or events assigned to this account.</footer></div>;
}
