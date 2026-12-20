import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import type {SupportCaseDetail,SupportMessage} from "@/app/support/support-components";
import {AdminSupportControls} from "../support-admin-controls";
import "@/app/support/support.css";
import "../support.css";

type AdminCase=SupportCaseDetail&{requester_id:string;requester_email:string|null;audit:{actor_label:string;action:string;old_status:string|null;new_status:string|null;old_priority:string|null;new_priority:string|null;note:string|null;created_at:string}[]};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}

export default async function AdminSupportCasePage({params}:{params:Promise<{caseId:string}>}){
  const {caseId}=await params,supabase=await createClient();
  const {data:claims,error:claimsError}=await supabase.auth.getClaims();
  if(claimsError||!claims?.claims?.sub)notFound();
  const {data,error}=await supabase.rpc("get_support_case",{p_case_id:caseId});
  if(error||!data)notFound();
  const supportCase=data as AdminCase;
  const messages=supportCase.messages as SupportMessage[];
  return <div className="admin-page admin-support-case">
    <div className="admin-page-back"><Link href="/admin/support">← Support queue</Link><span>CASE / {supportCase.id.slice(0,8).toUpperCase()}</span></div>
    <div className="dash-eyebrow">SUPPORT CASE · {supportCase.category.replaceAll("_"," ").toUpperCase()}</div>
    <h1>{supportCase.subject}</h1>
    <p className="admin-intro">Requester: {supportCase.requester_email??"Unknown"} · Opened {date(supportCase.created_at)}{supportCase.workspace_name?" · "+supportCase.workspace_name:""}{supportCase.event_title?" · "+supportCase.event_title:""}</p>
    <div className="admin-support-priority-strip"><span>Status: {supportCase.status.replaceAll("_"," ")}</span><span>Priority: {supportCase.priority}</span><span>Messages: {messages.length}</span></div>
    <section className="admin-support-messages"><h2>Conversation and internal notes</h2>
      {messages.map(message=><article className={"support-message"+(message.author_role==="platform_admin"?" support-message-admin":"")+(message.is_internal?" support-message-internal":"")} key={message.id}>
        <div><strong>{message.is_internal?"Internal administrator note":message.author_role==="platform_admin"?"Evendia Support":"Requester"}</strong><time>{date(message.created_at)}</time></div><p>{message.body}</p>
      </article>)}
    </section>
    {supportCase.audit?.length?<details className="admin-support-audit"><summary>Audit history ({supportCase.audit.length})</summary>{supportCase.audit.map((entry,index)=><article key={index}><strong>{entry.action.replaceAll("_"," ")}</strong><small>{entry.actor_label} · {date(entry.created_at)}</small>{entry.note?<p>{entry.note}</p>:null}</article>)}</details>:null}
    <AdminSupportControls caseId={supportCase.id} status={supportCase.status} priority={supportCase.priority}/>
  </div>;
}
