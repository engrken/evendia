import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {PublicReportControls} from "../report-controls";
import "../../../support/support.css";
import "../../reports.css";
type Audit={actor_label:string;action:string;old_status:string;new_status:string;old_priority:string;new_priority:string;note:string;created_at:string};
type Report={id:string;event_title:string;workspace_name:string;website_slug:string;category:string;details:string;status:string;priority:string;review_note:string|null;reviewed_at:string|null;created_at:string;updated_at:string;audit:Audit[]};
const labels:Record<string,string>={privacy_concern:"Privacy concern",harassment_safety:"Harassment or safety",misleading_information:"Misleading information",invitation_misuse:"Invitation misuse",other:"Other"};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}
export default async function PublicEventSafetyReportDetail({params}:{params:Promise<{reportId:string}>}){
 const {reportId}=await params,supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)notFound();
 const {data,error}=await supabase.rpc("get_platform_public_event_safety_report",{p_report_id:reportId});
 if(error||!data)notFound();
 const report=data as Report;
 return <div className="admin-page admin-support-case admin-guest-report-detail">
  <div className="admin-page-back"><Link href="/admin/reports/public">← Public visitor reports</Link><span>REPORT / {report.id.slice(0,8).toUpperCase()}</span></div>
  <div className="dash-eyebrow">PUBLIC EVENT WEBSITE REPORT · {labels[report.category]??report.category}</div>
  <h1>Visitor concern <em>review.</em></h1>
  <p className="admin-intro">Submitted {date(report.created_at)} · Event: {report.event_title} · Workspace: {report.workspace_name} · Website: /e/{report.website_slug}</p>
  <div className="admin-support-priority-strip"><span>Status: {report.status}</span><span>Priority: {report.priority}</span><span>Source: Turnstile-verified public page</span></div>
  <section className="admin-support-messages"><h2>Concern submitted by visitor</h2><div className="guest-report-details">{report.details}</div></section>
  <section className="admin-report-privacy-note"><strong>Visitor privacy</strong><p>No visitor identity, contact information, IP address, or Turnstile token is stored with the report. The event host cannot access this record.</p></section>
  {report.audit?.length?<details className="admin-support-audit" open><summary>Review history ({report.audit.length})</summary>{report.audit.map((entry,index)=><article key={index}>
   <strong>{entry.action.replaceAll("_"," ")}</strong><small>{entry.actor_label} · {date(entry.created_at)}</small>
   <small>{entry.old_status} → {entry.new_status} · {entry.old_priority} → {entry.new_priority}</small><p>{entry.note}</p>
  </article>)}</details>:null}
  <div className="admin-support-controls"><PublicReportControls reportId={report.id} status={report.status} priority={report.priority}/></div>
 </div>;
}
