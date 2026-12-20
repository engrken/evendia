import Link from "next/link";
import {WorkspaceCreateForm} from "../create-form";
export default function NewWorkspacePage(){
 return <div className="dash-page create-page">
  <div className="back-row"><Link href="/dashboard">← Back to overview</Link><span>WORKSPACE SETUP</span></div>
  <div className="create-heading"><div className="dash-eyebrow">A SEPARATE SPACE FOR A NEW TEAM OR BUSINESS</div><h1>Start a new <em>workspace.</em></h1><p>Create another tenant without mixing its events, team members, or documents with your existing workspace.</p></div>
  <WorkspaceCreateForm/>
  <p className="save-note">You can switch between workspaces from the organizer sidebar. Creating a workspace does not send email or invite anyone automatically.</p>
 </div>;
}
