import type {ReactNode} from "react";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {signOutAdminAction} from "@/app/auth/actions";
import "./admin.css";
export default async function AdminLayout({children}:Readonly<{children:ReactNode}>){
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)redirect("/admin/sign-in");
 const {data:hasGrant,error:grantError}=await supabase.rpc("has_platform_admin_grant");
 if(grantError||hasGrant!==true)redirect("/admin/sign-in");
 const {data:isAdmin,error:adminError}=await supabase.rpc("is_platform_admin");
 if(adminError||isAdmin!==true)redirect("/admin/mfa");
 const email=typeof claims.claims.email==="string"?claims.claims.email:"Platform administrator";
 return <div className="admin-shell"><header className="admin-topbar"><a className="client-brand" href="/">✳ evendia <span>PLATFORM</span></a><div className="client-account"><span>{email}</span><form action={signOutAdminAction}><button type="submit">Sign out</button></form></div></header><main className="admin-main">{children}</main><footer className="admin-footer">Restricted platform administration · AAL2 authenticator verification</footer></div>;
}
