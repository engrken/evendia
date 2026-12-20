const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),"utf8");
const migration=read("supabase/migrations/20261220054744_evendia_legal_and_data_governance.sql");
const authForm=read("app/auth/auth-form.tsx");
const authActions=read("app/auth/actions.ts");
const privacy=read("app/privacy/page.tsx");
const terms=read("app/terms/page.tsx");
const organizerLogin=read("app/auth/sign-in/page.tsx");
const clientLogin=read("app/(client-auth)/client/sign-in/page.tsx");
const adminLogin=read("app/(admin-auth)/admin/sign-in/page.tsx");
const ownerRequest=read("app/dashboard/data-requests/actions.ts");
const ownerPage=read("app/dashboard/data-requests/page.tsx");
const adminActions=read("app/admin/actions.ts");
const adminQueue=read("app/admin/data-requests/page.tsx");
const dashboardShell=read("app/dashboard/dashboard-shell.tsx");
const rootLayout=read("app/layout.tsx");
const landing=read("app/page.tsx");

test("versioned legal acknowledgement is server-written and inaccessible via direct table grants",()=>{
  assert.match(migration,/create table public\.user_legal_acceptances/i);
  assert.match(migration,/alter table public\.user_legal_acceptances enable row level security/i);
  assert.match(migration,/revoke all on public\.user_legal_acceptances from public, anon, authenticated/i);
  assert.match(migration,/record_user_legal_acceptance/i);
  assert.match(migration,/2026-12-20-v1/g);
  assert.match(migration,/p_portal not in \('organizer','client','admin'\)/i);
});

test("all three sign-in portals use the blocking legal acknowledgement",()=>{
  assert.match(authForm,/auth-legal-overlay/);
  assert.match(authForm,/aria-modal="true"/);
  assert.match(authForm,/I have read the Privacy Notice and agree to the Terms of Service/);
  assert.match(organizerLogin,/AuthForm mode="sign-in" portal="organizer"/);
  assert.match(clientLogin,/AuthForm mode="sign-in" portal="client"/);
  assert.match(adminLogin,/AuthForm mode="sign-in" portal="admin"/);
  assert.match(rootLayout,/\.\/auth\/legal\.css/);
});

test("server sign-in enforces acknowledgement and fails closed if it cannot be recorded",()=>{
  assert.match(authActions,/legalAccepted/);
  assert.match(authActions,/record_user_legal_acceptance/);
  assert.match(authActions,/await supabase\.auth\.signOut\(\)/);
  assert.match(authActions,/TERMS_VERSION="2026-12-20-v1"/);
  assert.match(authActions,/PRIVACY_VERSION="2026-12-20-v1"/);
});

test("privacy and terms routes clearly identify themselves as initial drafts",()=>{
  assert.match(privacy,/INITIAL PUBLICATION DRAFT/);
  assert.match(terms,/INITIAL PUBLICATION DRAFT/);
  assert.match(privacy,/operator's direct privacy contact details/);
  assert.match(terms,/legal name and service address/);
  assert.match(privacy,/category-specific retention periods/);
  assert.match(terms,/No automatic workspace purge is enabled/);
  assert.match(landing,/href="\/privacy"/);
  assert.match(landing,/href="\/terms"/);
});

test("workspace erasure can only be requested and withdrawn by its current owner",()=>{
  assert.match(migration,/only the workspace owner can request workspace erasure/i);
  assert.match(migration,/only the workspace owner can view its data requests/i);
  assert.match(migration,/only the workspace owner can withdraw this request/i);
  assert.match(migration,/workspace_data_requests_one_open_per_workspace_uq/i);
  assert.match(ownerRequest,/request_workspace_data_erasure/);
  assert.match(ownerRequest,/withdraw_workspace_data_request/);
  assert.match(ownerPage,/activeMembership\.role!=="owner"/);
  assert.match(dashboardShell,/ownerOnly:true/);
});

test("platform review queue and mutations require AAL2 and record review actions",()=>{
  assert.match(migration,/if not private\.is_platform_admin\(\) then/i);
  assert.match(migration,/platform administrator aal2 authorization required/i);
  assert.match(migration,/list_platform_workspace_data_requests/i);
  assert.match(migration,/review_workspace_data_request/i);
  assert.match(adminActions,/reviewWorkspaceDataRequestAction/);
  assert.match(adminActions,/supabase\.rpc\("is_platform_admin"\)/);
  assert.match(adminQueue,/list_platform_workspace_data_requests/);
});

test("erasure workflow contains no hard delete, truncate, or drop operation",()=>{
  assert.doesNotMatch(migration,/\bdelete\s+from\b/i);
  assert.doesNotMatch(migration,/\btruncate\b|\bdrop\s+table\b/i);
  assert.match(migration,/no purge path/i);
  assert.match(migration,/status in \('requested','under_review','on_hold','declined','withdrawn','closed'\)/i);
});


test("outbound email recovery is separately disabled until an explicit delivery gate is enabled",()=>{
  assert.match(authActions,/EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED!==\"true\"/);
  assert.ok(authActions.indexOf("EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED")<authActions.indexOf("resetPasswordForEmail"));
  const forgot=read("app/auth/forgot-password/page.tsx");
  assert.match(forgot,/EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED/);
  assert.match(forgot,/No reset email will be sent/);
});
