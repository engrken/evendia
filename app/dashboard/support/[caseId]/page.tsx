import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {UserSupportConversation,type SupportCaseDetail} from "@/app/support/support-components";
import "@/app/support/support.css";

export default async function OrganizerSupportCasePage({params}:{params:Promise<{caseId:string}>}){
  const {caseId}=await params;
  const supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  if(claimsError||!claims?.claims?.sub)redirect("/auth/sign-in");
  const {data,error}=await supabase.rpc("get_support_case",{p_case_id:caseId});
  if(error||!data)notFound();
  const supportCase=data as SupportCaseDetail;
  return <div className="dash-page support-page">
    <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>HELP AND SUPPORT</span></div>
    <UserSupportConversation supportCase={supportCase}/>
  </div>;
}
