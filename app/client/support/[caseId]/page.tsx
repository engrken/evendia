import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {UserSupportConversation,type SupportCaseDetail} from "@/app/support/support-components";
import "@/app/support/support.css";

export default async function ClientSupportCasePage({params}:{params:Promise<{caseId:string}>}){
  const {caseId}=await params;
  const supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  if(claimsError||!claims?.claims?.sub)return null;
  const {data,error}=await supabase.rpc("get_support_case",{p_case_id:caseId});
  if(error||!data)notFound();
  return <div className="client-page support-page">
    <UserSupportConversation supportCase={data as SupportCaseDetail} clientMode={true}/>
  </div>;
}
