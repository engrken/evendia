import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import "@/app/support/support.css";
import "./support.css";

type SupportCaseSummary={
  id:string;requester_email:string;workspace_name:string|null;event_title:string|null;category:string;
  subject:string;status:string;priority:string;created_at:string;updated_at:string;last_message:string|null;
};
const statusLabels:Record<string,string>={open:"Open",in_progress:"In progress",waiting_on_requester:"Waiting on requester",resolved:"Resolved",closed:"Closed"};
const categoryLabels:Record<string,string>={account_access:"Account access",workspace:"Workspace",event_management:"Event management",privacy_request:"Privacy request",abuse_safety:"Abuse or safety",bug_report:"Bug report",other:"Other"};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}

export default async function AdminSupportQueuePage(){
  const supabase=await createClient();
  const {data,error}=await supabase.rpc("list_platform_support_cases",{p_status:null,p_limit:200});
  if(error)throw new Error("Unable to load the platform support queue.");
  const cases=((data as {cases?:SupportCaseSummary[]}|null)?.cases??[]);
  const open=cases.filter(item=>["open","in_progress","waiting_on_requester"].includes(item.status));
  const safety=cases.filter(item=>item.category==="abuse_safety"&&["open","in_progress","waiting_on_requester"].includes(item.status));
  return <div className="admin-page admin-support-page">
    <div className="admin-page-back"><Link href="/admin">← Platform overview</Link><span>PLATFORM / SUPPORT AND MODERATION</span></div>
    <div className="dash-eyebrow">SUPPORT AND MODERATION</div><h1>Care for every <em>request.</em></h1>
    <p className="admin-intro">Review account, workspace, event, privacy, bug, and abuse/safety reports. Platform actions require AAL2 and are logged; internal notes are never visible to requesters.</p>
    <div className="admin-summary-row">
      <article><small>Cases returned</small><strong>{cases.length}</strong></article>
      <article><small>Open / active</small><strong>{open.length}</strong></article>
      <article><small>Open abuse / safety</small><strong>{safety.length}</strong></article>
    </div>
    {cases.length?<div className="admin-support-queue">{cases.map(item=><Link href={"/admin/support/"+item.id} className="admin-support-queue-card" key={item.id}>
      <div className="admin-support-queue-top"><span className={"support-status support-status-"+item.status}>{statusLabels[item.status]??item.status}</span><span className={"admin-support-priority admin-support-priority-"+item.priority}>{item.priority.toUpperCase()}</span><time>{date(item.updated_at)}</time></div>
      <h2>{item.subject}</h2><div className="admin-support-meta"><span>{categoryLabels[item.category]??item.category}</span><span>{item.requester_email}</span>{item.workspace_name?<span>{item.workspace_name}</span>:null}{item.event_title?<span>{item.event_title}</span>:null}</div>
      <p>{item.last_message??"No messages yet."}</p><span className="admin-support-open">Review case →</span>
    </Link>)}</div>:<div className="admin-empty-state"><strong>No support cases yet.</strong><p>New in-app requests from organizers and event clients will appear here.</p></div>}
  </div>;
}
