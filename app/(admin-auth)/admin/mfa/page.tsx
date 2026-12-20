import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {AdminMfaChallenge} from "./admin-mfa";
import "../../../dashboard/dashboard.css";
import "../../../admin/admin.css";
export default async function AdminMfaPage(){
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")redirect("/explore?view=admin");
 const supabase=await createClient(),{data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)redirect("/admin/sign-in");
 const {data:hasGrant,error:grantError}=await supabase.rpc("has_platform_admin_grant");
 if(grantError||hasGrant!==true)redirect("/admin/sign-in");
 const {data:isAdmin}=await supabase.rpc("is_platform_admin");if(isAdmin===true)redirect("/admin");
 return <main className="auth-page admin-mfa-page"><Link className="auth-brand" href="/">✳ evendia</Link><AdminMfaChallenge/><footer>RESTRICTED PLATFORM ACCESS · MULTI-FACTOR AUTHENTICATION</footer></main>;
}
