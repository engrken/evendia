"use client";
import {useEffect,useState,useActionState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {saveWorkspaceBusinessProfileAction,addWorkspaceBusinessDocumentAction,removeWorkspaceBusinessDocumentAction,submitWorkspaceBusinessVerificationAction,type BusinessActionState} from "./actions";

export type BusinessProfile={legal_name:string;display_name:string;entity_type:string;registration_authority:string;registration_number:string;business_address:string;status:string;submitted_at:string|null;reviewed_at:string|null;reviewer_note:string|null};
export type BusinessDocument={id:string;file_name:string;mime_type:string;file_size:number;document_type:string;uploaded_at:string};
export type BusinessAudit={action:string;from_status:string|null;to_status:string|null;note:string|null;created_at:string};
const statusText:Record<string,string>={draft:"Draft",pending:"Under review",needs_information:"Changes requested",verified:"Verified",rejected:"Not approved"};
const docText:Record<string,string>={business_registration:"Business registration",tax_registration:"Tax registration",local_permit:"Local business permit",supporting_document:"Other supporting document"};
const editableStatuses=["draft","needs_information","rejected"];
const formatDate=(value:string)=>new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
const formatBytes=(value:number)=>value<1024*1024?Math.ceil(value/1024)+" KB":(value/1024/1024).toFixed(1)+" MB";
export function BusinessVerificationForm({workspaceId,workspaceName,profile,documents,audit}:{workspaceId:string;workspaceName:string;profile:BusinessProfile|null;documents:BusinessDocument[];audit:BusinessAudit[]}){
 const router=useRouter();
 const [legalName,setLegalName]=useState(profile?.legal_name??"");
 const [displayName,setDisplayName]=useState(profile?.display_name??workspaceName);
 const [entityType,setEntityType]=useState(profile?.entity_type??"sole_proprietorship");
 const [authority,setAuthority]=useState(profile?.registration_authority??"DTI");
 const [registrationNumber,setRegistrationNumber]=useState(profile?.registration_number??"");
 const [businessAddress,setBusinessAddress]=useState(profile?.business_address??"");
 const [documentType,setDocumentType]=useState("business_registration");
 const [uploading,setUploading]=useState(false);
 const [uploadMessage,setUploadMessage]=useState("");
 const [uploadError,setUploadError]=useState("");
 const [fileInputKey,setFileInputKey]=useState(0);
 const [removeError,setRemoveError]=useState("");
 const [saveState,saveAction,savePending]=useActionState(saveWorkspaceBusinessProfileAction.bind(null,workspaceId),{} as BusinessActionState);
 const [submitState,submitAction,submitPending]=useActionState(submitWorkspaceBusinessVerificationAction.bind(null,workspaceId),{} as BusinessActionState);
 const status=profile?.status??"not_submitted";
 const editable=!profile||editableStatuses.includes(status);
 const ready=Boolean(profile)||Boolean(saveState.message);
 useEffect(()=>{if(saveState.message)router.refresh();},[saveState.message,router]);
 useEffect(()=>{if(submitState.message)router.refresh();},[submitState.message,router]);

 async function uploadFiles(files:FileList|null){
  setUploadError("");setUploadMessage("");setRemoveError("");
  if(!files||!files.length)return;
  if(!ready){setUploadError("Save your business details before uploading documents.");return;}
  const remaining=5-documents.length;
  if(remaining<=0){setUploadError("You have reached the five-document limit.");return;}
  const chosen=Array.from(files).slice(0,remaining);
  setUploading(true);
  const supabase=createClient();
  let completed=0;
  for(const file of chosen){
   if(!["application/pdf","image/jpeg","image/png"].includes(file.type)){setUploadError(file.name+": choose a PDF, JPG, or PNG file.");continue;}
   if(file.size<1||file.size>10*1024*1024){setUploadError(file.name+": file must be 10 MB or smaller.");continue;}
   const ext=file.type==="application/pdf"?"pdf":file.type==="image/png"?"png":"jpg";
   const objectPath=workspaceId+"/"+crypto.randomUUID()+"."+ext;
   const {error:storageError}=await supabase.storage.from("evendia-business-verification").upload(objectPath,file,{contentType:file.type,upsert:false,cacheControl:"3600"});
   if(storageError){setUploadError("Upload failed for "+file.name+". Check your connection and workspace access.");continue;}
   const result=await addWorkspaceBusinessDocumentAction(workspaceId,objectPath,file.name,file.type,file.size,documentType);
   if(result.error){
    await supabase.storage.from("evendia-business-verification").remove([objectPath]);
    setUploadError(result.error);
    continue;
   }
   completed+=1;
  }
  setUploading(false);setFileInputKey(v=>v+1);
  if(completed){setUploadMessage(completed+" document(s) added to your private submission.");router.refresh();}
 }
 async function removeDocument(documentId:string){
  setRemoveError("");
  const result=await removeWorkspaceBusinessDocumentAction(workspaceId,documentId);
  if(result.error){setRemoveError(result.error);return;}
  router.refresh();
 }
 return <div className="business-verification-layout">
  <section className="client-access-card">
   <div className="business-status-row"><div><div className="dash-eyebrow">CURRENT STATUS</div><h2>{statusText[status]??"Not submitted"}</h2></div><span className={"business-status status-"+status}>{status==="verified"?"VERIFIED":status==="pending"?"IN REVIEW":status==="needs_information"?"ACTION NEEDED":status==="rejected"?"NOT APPROVED":"NOT VERIFIED"}</span></div>
   <p>{status==="verified"?"Your submitted business documents have been reviewed by an Evendia platform administrator.":status==="pending"?"Your details and documents are locked while the platform team reviews your submission.":status==="needs_information"?"The review team requested corrections. Update the details or add supporting documents, then submit again.":status==="rejected"?"Your previous submission was not approved. Review the administrator's note, update your details or documents, and submit again.":"Complete your legal business details and attach at least one supporting document to request verification."}</p>
   {profile?.reviewer_note?<div className="business-review-note"><strong>Review team's note</strong><p>{profile.reviewer_note}</p></div>:null}
   <form className="business-profile-form" action={saveAction}>
    <div className="dash-eyebrow">BUSINESS INFORMATION</div>
    <label htmlFor="business-legal-name">Registered legal name</label><input id="business-legal-name" name="legalName" value={legalName} onChange={e=>setLegalName(e.target.value)} minLength={2} maxLength={180} required disabled={!editable}/>
    <label htmlFor="business-display-name">Business or public name</label><input id="business-display-name" name="displayName" value={displayName} onChange={e=>setDisplayName(e.target.value)} minLength={2} maxLength={120} required disabled={!editable}/>
    <label htmlFor="business-entity-type">Business structure</label><select id="business-entity-type" name="entityType" value={entityType} onChange={e=>setEntityType(e.target.value)} disabled={!editable}><option value="sole_proprietorship">Sole proprietorship</option><option value="partnership">Partnership</option><option value="corporation">Corporation</option><option value="cooperative">Cooperative</option><option value="other">Other / organization</option></select>
    <label htmlFor="business-authority">Registration or issuing authority</label><select id="business-authority" name="authority" value={authority} onChange={e=>setAuthority(e.target.value)} disabled={!editable}><option value="DTI">DTI — Department of Trade and Industry</option><option value="SEC">SEC — Securities and Exchange Commission</option><option value="CDA">CDA — Cooperative Development Authority</option><option value="BIR">BIR — Bureau of Internal Revenue</option><option value="LGU">LGU — Local Government Unit</option><option value="OTHER">Other government or recognized authority</option></select>
    <label htmlFor="business-registration-number">Registration / permit number</label><input id="business-registration-number" name="registrationNumber" value={registrationNumber} onChange={e=>setRegistrationNumber(e.target.value)} minLength={2} maxLength={100} required disabled={!editable}/>
    <label htmlFor="business-address">Registered business address</label><textarea id="business-address" name="businessAddress" value={businessAddress} onChange={e=>setBusinessAddress(e.target.value)} minLength={5} maxLength={300} rows={3} required disabled={!editable}/>
    {saveState.error?<p className="auth-feedback auth-feedback-error" role="alert">{saveState.error}</p>:null}
    {saveState.message?<p className="auth-feedback auth-feedback-success" role="status">{saveState.message}</p>:null}
    {editable?<button className="dash-outline-button" type="submit" disabled={savePending}>{savePending?"Saving…":"Save business details"}</button>:null}
   </form>
   <div className="business-documents-section">
    <div className="dash-eyebrow">SUPPORTING DOCUMENTS</div><h2>Proof of registration</h2>
    <p>Upload up to five files. Accepted formats: PDF, JPG, or PNG. Each file must be 10 MB or smaller. Documents are stored privately and never added to the public event website.</p>
    {editable?<div className="business-upload-form">
     <label htmlFor="business-document-type">Document category</label><select id="business-document-type" value={documentType} onChange={e=>setDocumentType(e.target.value)}><option value="business_registration">Business registration certificate</option><option value="tax_registration">Tax registration / BIR</option><option value="local_permit">Local business permit</option><option value="supporting_document">Other supporting document</option></select>
     <label htmlFor="business-document-file">Choose document file(s)</label><input key={fileInputKey} id="business-document-file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple disabled={!ready||uploading||documents.length>=5} onChange={e=>void uploadFiles(e.target.files)}/>
     <small>{documents.length} of 5 documents uploaded. Save business details before uploading.</small>
    </div>:<p className="business-lock-note">Documents are locked while the request is in review or after approval.</p>}
    {uploading?<p className="event-workspace-message" role="status">Uploading files privately…</p>:null}
    {uploadMessage?<p className="auth-feedback auth-feedback-success" role="status">{uploadMessage}</p>:null}
    {uploadError?<p className="auth-feedback auth-feedback-error" role="alert">{uploadError}</p>:null}
    {removeError?<p className="auth-feedback auth-feedback-error" role="alert">{removeError}</p>:null}
    {documents.length?<div className="business-document-list">{documents.map(doc=><article key={doc.id}><div><strong>{doc.file_name}</strong><small>{docText[doc.document_type]??doc.document_type} · {formatBytes(Number(doc.file_size))} · {formatDate(doc.uploaded_at)}</small></div>{editable?<button className="client-revoke-button" type="button" onClick={()=>void removeDocument(doc.id)}>Remove</button>:<span className="business-doc-locked">Attached</span>}</article>)}</div>:<p className="client-access-empty">No supporting documents uploaded yet.</p>}
   </div>
   {editable?<form className="business-submit-form" action={submitAction}>
    {submitState.error?<p className="auth-feedback auth-feedback-error" role="alert">{submitState.error}</p>:null}
    {submitState.message?<p className="auth-feedback auth-feedback-success" role="status">{submitState.message}</p>:null}
    <button className="dash-button" type="submit" disabled={submitPending||uploading||!profile||documents.length===0}>{submitPending?"Submitting…":"Submit for business verification →"}</button>
    <small>By submitting, you confirm that the business details and uploaded documents are accurate and that you are authorized to submit them on behalf of the business.</small>
   </form>:null}
  </section>
  <aside className="client-access-card business-process-card"><div className="dash-eyebrow">HOW REVIEW WORKS</div><h2>Clear, careful, and private.</h2><ol><li><strong>Submit details</strong><span>Enter the registered business name, registration type, number, and address.</span></li><li><strong>Attach proof</strong><span>Provide at least one official registration or supporting document.</span></li><li><strong>Platform review</strong><span>An authorized platform reviewer checks the submission and records a decision.</span></li><li><strong>Trust status</strong><span>Approved submissions receive a Verified status. No numeric score is assigned from document upload alone.</span></li></ol>
   {audit.length?<div className="business-audit"><div className="dash-eyebrow">RECENT ACTIVITY</div>{audit.slice(0,5).map((entry,index)=><div key={index}><strong>{entry.action.replaceAll("_"," ")}</strong><small>{formatDate(entry.created_at)}</small>{entry.note?<p>{entry.note}</p>:null}</div>)}</div>:null}
  </aside>
 </div>;
}
