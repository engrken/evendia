import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {PlatformAdminManager} from "./admin-manager";
import "./administrators.css";
type AdminData={admins?:{user_id:string;email:string|null;email_confirmed_at:string|null;granted_by:string|null;granted_by_email:string|null;created_at:string}[]};
type AuditData={entries?:{id:string;action:string;actor_label:string;target_email:string;reason:string;created_at:string}[]};
export default async function PlatformAdministratorsPage(){
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 const currentUserId=claims?.claims?.sub;
 if(claimsError||!currentUserId)redirect("/admin/sign-in");
 const {data:isAdmin,error:adminAuthError}=await supabase.rpc("is_platform_admin");
 if(adminAuthError||isAdmin!==true)redirect("/admin/mfa");
 const [{data:adminData,error:adminError},{data:auditData,error:auditError}]=await Promise.all([
  supabase.rpc("list_platform_admins"),
  supabase.rpc("list_platform_admin_audit",{p_limit:50})
 ]);
 if(adminError||auditError)throw new Error("Unable to load platform administrator access records.");
 const admins=((adminData??{}) as AdminData).admins??[];
 const audit=((auditData??{}) as AuditData).entries??[];
 return <div className="admin-page platform-admin-page">
  <div className="admin-page-back"><a href="/admin">← Platform overview</a><span>SECURITY & ACCESS</span></div>
  <div className="dash-eyebrow">GLOBAL PRIVILEGE MANAGEMENT</div>
  <h1>Platform <em>administrators.</em></h1>
  <p className="admin-intro">Manage the small set of accounts trusted with cross-tenant platform operations. Every change is re-authorized by the database using the current AAL2 session and recorded for review.</p>
  <PlatformAdminManager admins={admins} audit={audit} currentUserId={currentUserId}/>
 </div>;
}
