import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type Tenant={workspace_id:string;workspace_name:string;slug:string;created_at:string;primary_contact_email:string;member_count:number;event_count:number;verification_status:string;business_legal_name:string|null;registration_authority:string|null;submitted_at:string|null;reviewed_at:string|null};
const statusLabel:Record<string,string>={not_submitted:"Not submitted",draft:"Draft",pending:"Under review",needs_information:"Changes requested",verified:"Verified",rejected:"Not approved"};
export default async function AdminTenantsPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("list_platform_tenants");
 if(error)throw new Error("Unable to load the tenant directory.");
 const tenants=((data as {tenants?:Tenant[]}|null)?.tenants??[]);
 return <div className="admin-page">
  <div className="admin-page-back"><Link href="/admin">← Platform overview</Link><span>PLATFORM / TENANTS</span></div>
  <div className="dash-eyebrow">TENANT DIRECTORY</div><h1>Know who is <em>building here.</em></h1>
  <p className="admin-intro">Workspace-level visibility for platform support and trust operations. Guest contact records and event invitation contents are not included in this directory.</p>
  <div className="admin-summary-row"><article><small>Workspaces returned</small><strong>{tenants.length}</strong></article><article><small>Verified businesses</small><strong>{tenants.filter(t=>t.verification_status==="verified").length}</strong></article><article><small>Awaiting review</small><strong>{tenants.filter(t=>t.verification_status==="pending").length}</strong></article></div>
  <section className="admin-table-card"><div className="admin-table-heading"><h2>All workspaces</h2><Link href="/admin/verifications">Review submissions →</Link></div>
   {tenants.length?<div className="admin-table-wrap"><table className="admin-data-table"><thead><tr><th>Workspace</th><th>Primary contact</th><th>Members</th><th>Events</th><th>Business verification</th><th></th></tr></thead><tbody>{tenants.map(t=><tr key={t.workspace_id}><td><strong>{t.workspace_name}</strong><small>{t.slug} · Created {new Intl.DateTimeFormat("en",{dateStyle:"medium"}).format(new Date(t.created_at))}</small>{t.business_legal_name?<small>{t.business_legal_name}</small>:null}</td><td>{t.primary_contact_email||"—"}</td><td>{t.member_count}</td><td>{t.event_count}</td><td><span className={"admin-status admin-status-"+t.verification_status}>{statusLabel[t.verification_status]??t.verification_status}</span></td><td><Link href={"/admin/verifications/"+t.workspace_id}>Details →</Link></td></tr>)}</tbody></table></div>:<div className="admin-empty-state"><strong>No tenant workspaces yet.</strong><p>New workspaces will appear here after an organizer creates an event or workspace.</p></div>}
   {tenants.length>=200?<p className="admin-table-footnote">Showing the latest 200 workspaces. Add paging before this directory is used at larger scale.</p>:null}
  </section>
 </div>;
}
