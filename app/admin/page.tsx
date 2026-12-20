import Link from "next/link";
export default function PlatformAdminHomePage(){
 return <div className="admin-page">
  <div className="dash-eyebrow">PLATFORM CONTROL ROOM</div>
  <h1>Steward the platform<br/><em>with care.</em></h1>
  <p className="admin-intro">Your platform administrator identity has been verified with an authenticator. This global role is separate from every workspace's owner and admin permissions.</p>
  <div className="admin-module-grid">
   <Link className="admin-module-card" href="/admin/tenants"><span>01</span><h2>Tenant directory</h2><p>Workspace discovery, primary contact, member and event counts, and business verification status.</p><small>OPEN TENANT DIRECTORY →</small></Link>
   <Link className="admin-module-card" href="/admin/verifications"><span>02</span><h2>Trust and verification</h2><p>Review host-submitted DTI, SEC, CDA, BIR, LGU, or other supporting business documents.</p><small>OPEN REVIEW QUEUE →</small></Link>
   <Link className="admin-module-card" href="/admin/administrators"><span>03</span><h2>Administrator access</h2><p>Review the platform administrator roster, grant access to existing confirmed accounts, and revoke old grants with an audit history.</p><small>MANAGE GLOBAL ACCESS →</small></Link>
   <Link className="admin-module-card" href="/admin/data-requests"><span>04</span><h2>Privacy and data requests</h2><p>Review workspace-erasure requests, keep an audit history, and record non-destructive decisions.</p><small>REVIEW DATA REQUESTS →</small></Link>
   <Link className="admin-module-card" href="/admin/privacy-requests"><span>05</span><h2>Guest & client privacy requests</h2><p>Review individual access, correction, erasure, restriction, objection, and portability requests.</p><small>OPEN PRIVACY RIGHTS QUEUE →</small></Link>
   <Link className="admin-module-card" href="/admin/support"><span>06</span><h2>Support and moderation</h2><p>Handle organizer/client requests, privacy questions, bugs, and abuse or safety reports.</p><small>OPEN SUPPORT QUEUE →</small></Link>
   <Link className="admin-module-card" href="/admin/reports"><span>07</span><h2>Guest safety reports</h2><p>Review invitation-verified guest concerns, set priority, and preserve an audited platform decision.</p><small>OPEN GUEST REPORT QUEUE →</small></Link>
   <article><span>08</span><h2>Platform operations</h2><p>Account support, abuse reports, and broader platform health tools.</p><small>PLANNED MILESTONE</small></article>
  </div>
  <div className="admin-security-note"><strong>Access boundary</strong><p>Global administrator access does not automatically grant workspace membership or expose guest contact records. Business-document previews use short-lived private links, and each review decision is re-authorized and audited. Administrator grants and revocations also require AAL2 and are audited separately.</p></div>
 </div>;
}