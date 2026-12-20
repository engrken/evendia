import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type Verification={workspace_id:string;workspace_name:string;slug:string;business_legal_name:string;business_display_name:string;entity_type:string;registration_authority:string;registration_number:string;business_address:string;status:string;submitted_at:string|null;primary_contact_email:string|null;document_count:number};
export default async function AdminVerificationsPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("list_platform_verifications",{p_status:"pending"});
 if(error)throw new Error("Unable to load business verification submissions.");
 const submissions=((data as {verifications?:Verification[]}|null)?.verifications??[]);
 return <div className="admin-page">
  <div className="admin-page-back"><Link href="/admin">← Platform overview</Link><span>PLATFORM / TRUST REVIEW</span></div>
  <div className="dash-eyebrow">BUSINESS VERIFICATION QUEUE</div><h1>Review with <em>care.</em></h1>
  <p className="admin-intro">Only submitted applications appear here. Open each workspace to review its evidence through short-lived private document links and record an auditable decision.</p>
  <div className="admin-summary-row"><article><small>Awaiting review</small><strong>{submissions.length}</strong></article><article><small>Decision types</small><strong>3</strong></article><article><small>Document privacy</small><strong>Private</strong></article></div>
  <section className="admin-table-card"><div className="admin-table-heading"><h2>Pending submissions</h2><Link href="/admin/tenants">Tenant directory →</Link></div>
   {submissions.length?<div className="admin-verification-list">{submissions.map(item=><article key={item.workspace_id}><div><div className="dash-eyebrow">{item.registration_authority} · {item.entity_type.replaceAll("_"," ")}</div><h2>{item.business_legal_name}</h2><p>{item.workspace_name} · {item.registration_number}</p><small>{item.primary_contact_email||"Primary contact unavailable"} · {item.document_count} document(s) · Submitted {item.submitted_at?new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.submitted_at)):"—"}</small></div><Link className="dash-outline-button" href={"/admin/verifications/"+item.workspace_id}>Review submission →</Link></article>)}</div>:<div className="admin-empty-state"><strong>No submissions are awaiting review.</strong><p>When a workspace submits business registration evidence, the request will appear here.</p></div>}
  </section>
 </div>;
}
