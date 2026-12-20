import type {ReactNode} from "react";
import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {signOutAdminAction} from "@/app/auth/actions";
import "./admin.css";
export default async function AdminLayout({children}:Readonly<{children:ReactNode}>){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=admin");
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)redirect("/admin/sign-in");
 const {data:hasGrant,error:grantError}=await supabase.rpc("has_platform_admin_grant");
 if(grantError||hasGrant!==true)redirect("/admin/sign-in");
 const {data:isAdmin,error:adminError}=await supabase.rpc("is_platform_admin");
 if(adminError||isAdmin!==true)redirect("/admin/mfa");
 const email=typeof claims.claims.email==="string"?claims.claims.email:"Platform administrator";
 return <div className="admin-shell"><header className="admin-topbar"><Link className="client-brand" href="/">✳ evendia <span>PLATFORM</span></Link><nav className="admin-nav" aria-label="Platform navigation"><Link href="/admin">Overview</Link><Link href="/admin/tenants">Tenants</Link><Link href="/admin/verifications">Business verification</Link><Link href="/admin/administrators">Administrators</Link><Link href="/admin/data-requests">Workspace erasure</Link><Link href="/admin/privacy-requests">Privacy rights</Link><Link href="/admin/support">Support</Link><Link href="/admin/reports">Guest reports</Link></nav><div className="client-account"><span>{email}</span><form action={signOutAdminAction}><button type="submit">Sign out</button></form></div></header><main className="admin-main">{children}</main><footer className="admin-footer">Restricted platform administration · AAL2 authenticator verification</footer></div>;
}
