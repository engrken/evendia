import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {VerificationReview} from "../../verification-review";
type Document={id:string;file_name:string;mime_type:string;file_size:number;document_type:string;uploaded_at:string;object_path:string};
type Audit={action:string;from_status:string|null;to_status:string|null;note:string|null;created_at:string};
type Details={workspace?:{id:string;name:string;slug:string;created_at:string};profile:({legal_name:string;display_name:string;entity_type:string;registration_authority:string;registration_number:string;business_address:string;status:string;submitted_at:string|null;reviewed_at:string|null;reviewer_note:string|null})|null;documents:Document[];audit:Audit[]};
export default async function AdminVerificationDetailPage({params}:{params:Promise<{workspaceId:string}>}){
 const {workspaceId}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId))notFound();
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("get_platform_tenant_verification",{p_workspace_id:workspaceId});
 if(error||!data)notFound();
 const details=data as Details;
 if(!details.workspace)notFound();
 const documents=await Promise.all((details.documents??[]).map(async doc=>{
  const {data:signed,error:signedError}=await supabase.storage.from("evendia-business-verification").createSignedUrl(doc.object_path,300);
  return {...doc,signedUrl:signedError?null:signed?.signedUrl??null};
 }));
 const profile=details.profile;
 return <div className="admin-page">
  <div className="admin-page-back"><Link href="/admin/verifications">← Review queue</Link><span>PLATFORM / TENANT REVIEW</span></div>
  <div className="dash-eyebrow">WORKSPACE BUSINESS VERIFICATION</div><h1>{profile?.legal_name??details.workspace.name}</h1>
  <p className="admin-intro">{details.workspace.name} · {details.workspace.slug}. Review the submitted registration details and supporting evidence. Document links expire after five minutes.</p>
  {profile?<><div className="admin-detail-grid"><article><small>Business display name</small><strong>{profile.display_name}</strong></article><article><small>Entity type</small><strong>{profile.entity_type.replaceAll("_"," ")}</strong></article><article><small>Issuing authority</small><strong>{profile.registration_authority}</strong></article><article><small>Registration number</small><strong>{profile.registration_number}</strong></article><article className="wide"><small>Registered business address</small><strong>{profile.business_address}</strong></article><article><small>Status</small><strong className={"admin-status admin-status-"+profile.status}>{profile.status.replaceAll("_"," ")}</strong></article><article><small>Submitted</small><strong>{profile.submitted_at?new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(profile.submitted_at)):"—"}</strong></article></div>
   {profile.reviewer_note?<div className="admin-review-note"><strong>Previous reviewer note</strong><p>{profile.reviewer_note}</p></div>:null}
   <section className="admin-table-card admin-documents-card"><div className="admin-table-heading"><h2>Private supporting documents</h2><span>{documents.length} file(s)</span></div>{documents.length?<div className="admin-document-list">{documents.map(doc=><article key={doc.id}><div><strong>{doc.file_name}</strong><small>{doc.document_type.replaceAll("_"," ")} · {doc.mime_type} · {(Number(doc.file_size)/1024/1024).toFixed(1)} MB</small></div>{doc.signedUrl?<a href={doc.signedUrl} target="_blank" rel="noreferrer">Open securely ↗</a>:<span>Could not prepare secure link</span>}</article>)}</div>:<p>No documents were attached.</p>}</section>
   {profile.status==="pending"?<VerificationReview workspaceId={workspaceId}/>:<div className="admin-security-note">This submission is not awaiting a decision. The review controls are available only while its status is pending.</div>}
   {details.audit?.length?<section className="admin-table-card admin-audit-card"><div className="admin-table-heading"><h2>Decision history</h2></div><div className="admin-audit-list">{details.audit.map((entry,index)=><article key={index}><strong>{entry.action.replaceAll("_"," ")}</strong><small>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(entry.created_at))}</small>{entry.note?<p>{entry.note}</p>:null}</article>)}</div></section>:null}
  </>:<div className="admin-empty-state"><strong>No verification profile has been submitted.</strong><p>This workspace has not saved any business registration details.</p></div>}
 </div>;
}
