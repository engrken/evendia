import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import "../../support/support.css";
import "../reports.css";
type PublicReportSummary={id:string;event_title:string;workspace_name:string;website_slug:string;category:string;details_preview:string;status:string;priority:string;created_at:string;updated_at:string;review_note:string|null};
const statusLabels:Record<string,string>={new:"New",reviewing:"Reviewing",resolved:"Resolved",dismissed:"Dismissed"};
const categoryLabels:Record<string,string>={privacy_concern:"Privacy concern",harassment_safety:"Harassment or safety",misleading_information:"Misleading information",invitation_misuse:"Invitation misuse",other:"Other"};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}
export default async function PublicEventSafetyReportsPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("list_platform_public_event_safety_reports",{p_status:null,p_limit:200});
 if(error)throw new Error("Unable to load public event safety reports.");
 const reports=((data as {reports?:PublicReportSummary[]}|null)?.reports??[]);
 const active=reports.filter(report=>report.status==="new"||report.status==="reviewing");
 const urgent=active.filter(report=>report.priority==="urgent");
 return <div className="admin-page admin-support-page admin-guest-reports">
  <div className="admin-page-back"><Link href="/admin/reports">← Guest safety reports</Link><span>PLATFORM / PUBLIC VISITOR REPORTS</span></div>
  <div className="dash-eyebrow">PUBLIC EVENT WEBSITE REPORTS</div>
  <h1>Public concerns, <em>reviewed.</em></h1>
  <p className="admin-intro">These reports are accepted only after server-side Cloudflare Turnstile validation. No visitor name, email, phone number, or IP address is collected. Event hosts cannot access reports through tenant routes.</p>
  <div className="admin-summary-row"><article><small>Reports returned</small><strong>{reports.length}</strong></article><article><small>New / reviewing</small><strong>{active.length}</strong></article><article><small>Urgent and active</small><strong>{urgent.length}</strong></article></div>
  {reports.length?<div className="admin-support-queue">{reports.map(report=><Link href={"/admin/reports/public/"+report.id} className="admin-support-queue-card" key={report.id}>
   <div className="admin-support-queue-top"><span className={"support-status support-status-"+report.status}>{statusLabels[report.status]??report.status}</span><span className={"admin-support-priority admin-support-priority-"+report.priority}>{report.priority.toUpperCase()}</span><time>{date(report.created_at)}</time></div>
   <h2>{categoryLabels[report.category]??report.category}</h2>
   <div className="admin-support-meta"><span>{report.event_title}</span><span>{report.workspace_name}</span><span>/e/{report.website_slug}</span></div>
   <p>{report.details_preview}</p><span className="admin-support-open">Review report →</span>
  </Link>)}</div>:<div className="admin-empty-state"><strong>No public visitor reports yet.</strong><p>Reports from public event pages appear here after Turnstile verification and database rate limiting.</p></div>}
 </div>;
}
