import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {resolveActiveWorkspaceId} from "@/lib/supabase/workspace-context";
import {BusinessVerificationForm,type BusinessProfile,type BusinessDocument,type BusinessAudit} from "./verification-form";
import "./business.css";

type VerificationData={workspace?:{id:string;name:string;slug:string;created_at:string};profile:BusinessProfile|null;documents?:BusinessDocument[];audit?:BusinessAudit[]};
export default async function BusinessVerificationPage(){
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 const userId=claims?.claims?.sub;
 if(claimsError||!userId)notFound();
 const {data:memberships,error}=await supabase.from("workspace_members")
  .select("workspace_id,role,created_at,workspaces(id,name,slug,created_at)").eq("user_id",userId).order("created_at",{ascending:true});
 if(error||!memberships?.length)notFound();
 const activeWorkspaceId=await resolveActiveWorkspaceId(memberships.map(m=>m.workspace_id));
 const workspace=memberships.find(m=>m.workspace_id===activeWorkspaceId);
 if(!workspace||!["owner","admin"].includes(workspace.role))notFound();
 const details=workspace.workspaces as unknown as {id:string;name:string;slug:string;created_at:string};
 const {data:verification,error:verificationError}=await supabase.rpc("get_workspace_business_verification",{p_workspace_id:details.id});
 if(verificationError)throw new Error("Unable to load business verification.");
 const result=(verification??{}) as VerificationData;
 return <div className="dash-page business-page">
  <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>WORKSPACE TRUST</span></div>
  <div className="client-access-heading"><div className="dash-eyebrow">BUSINESS VERIFICATION</div><h1>Show clients who <em>you are.</em></h1><p>Submit your DTI, SEC, CDA, BIR, LGU, or other supporting business documents for review. Your documents remain private and are visible only to authorized workspace managers and MFA-verified Evendia reviewers.</p></div>
  <BusinessVerificationForm workspaceId={details.id} workspaceName={details.name} profile={result.profile??null} documents={result.documents??[]} audit={result.audit??[]}/>
  <p className="business-disclaimer">Evendia's verification indicates that submitted supporting documents were reviewed by the platform. It is not a government certification, legal opinion, or guarantee of business performance.</p>
 </div>;
}
