import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import "../support/support.css";
import "./reports.css";
type GuestSafetyReportSummary={id:string;event_title:string;workspace_name:string;category:string;details_preview:string;status:string;priority:string;created_at:string;updated_at:string;review_note:string|null};
const statusLabels:Record<string,string>={new:"New",reviewing:"Reviewing",resolved:"Resolved",dismissed:"Dismissed"};
const categoryLabels:Record<string,string>={privacy_concern:"Privacy concern",harassment_safety:"Harassment or safety",misleading_information:"Misleading information",invitation_misuse:"Invitation misuse",other:"Other"};
function date(value:string){return new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));}
export default async function GuestSafetyReportsPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("list_platform_guest_safety_reports",{p_status:null,p_limit:200});
 if(error)throw new Error("Unable to load guest safety reports.");
 const reports=((data as {reports?:GuestSafetyReportSummary[]}|null)?.reports??[]);
 const active=reports.filter(report=>report.status==="new"||report.status==="reviewing");
 const urgent=active.filter(report=>report.priority==="urgent");
 return <div className="admin-page admin-support-page admin-guest-reports">
  <div className="admin-page-back"><Link href="/admin">← Platform overview</Link><span>PLATFORM / GUEST SAFETY</span></div>
  <div className="dash-eyebrow">INVITATION-VERIFIED GUEST REPORTS</div>
  <h1>Listen with <em>care.</em></h1>
  <p className="admin-intro">Reports are submitted through active private invitations and reviewed only by Evendia platform administrators. The event host does not receive these reports. Every review decision is recorded; a report alone does not trigger a penalty or account restriction.</p>
  <div className="admin-public-report-link"><div><strong>Public event website reports</strong><p>Review concerns submitted by visitors after Turnstile verification.</p></div><Link href="/admin/reports/public">Open visitor report queue →</Link></div>
  <div className="admin-summary-row"><article><small>Reports returned</small><strong>{reports.length}</strong></article><article><small>New / reviewing</small><strong>{active.length}</strong></article><article><small>Urgent and active</small><strong>{urgent.length}</strong></article></div>
  {reports.length?<div className="admin-support-queue">{reports.map(report=><Link href={"/admin/reports/"+report.id} className="admin-support-queue-card" key={report.id}>
   <div className="admin-support-queue-top"><span className={"support-status support-status-"+report.status}>{statusLabels[report.status]??report.status}</span><span className={"admin-support-priority admin-support-priority-"+report.priority}>{report.priority.toUpperCase()}</span><time>{date(report.created_at)}</time></div>
   <h2>{categoryLabels[report.category]??report.category}</h2>
   <div className="admin-support-meta"><span>{report.event_title}</span><span>{report.workspace_name}</span><span>Verified invitation</span></div>
   <p>{report.details_preview}</p><span className="admin-support-open">Review report →</span>
  </Link>)}</div>:<div className="admin-empty-state"><strong>No guest reports yet.</strong><p>Reports from guests with a currently valid private invitation will appear here.</p></div>}
 </div>;
}
