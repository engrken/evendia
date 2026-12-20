const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),"utf8");
const leastPrivilege=read("supabase/migrations/20261220043503_evendia_least_privilege_public_api.sql");
const adminRoster=read("supabase/migrations/20261220043739_evendia_platform_admin_roster.sql");
const adminEmailFix=read("supabase/migrations/20261220044014_evendia_platform_admin_email_regex.sql");
const bootstrap=read("supabase/operations/provision-first-platform-admin.sql");
const eventActions=read("app/dashboard/actions.ts");
const teamActions=read("app/dashboard/team/actions.ts");
const businessActions=read("app/dashboard/business/actions.ts");
const clientActions=read("app/dashboard/events/[eventId]/clients/actions.ts");
const adminPage=read("app/admin/administrators/page.tsx");
const adminMfaPage=read("app/(admin-auth)/admin/mfa/page.tsx");
const authActions=read("app/auth/actions.ts");
const firstAdminGuide=read("docs/FIRST_PLATFORM_ADMIN.md");

test("anonymous public-table, sequence and future-object grants are revoked",()=>{
 assert.match(leastPrivilege,/revoke all privileges on all tables in schema public from anon/i);
 assert.match(leastPrivilege,/revoke all privileges on all sequences in schema public from anon/i);
 assert.match(leastPrivilege,/alter default privileges for role postgres in schema public revoke all on tables from anon/i);
 assert.match(leastPrivilege,/alter default privileges for role postgres in schema public revoke execute on functions from anon/i);
});
test("event mutations and shared record actions check the active workspace",()=>{
 assert.match(eventActions,/getActiveWorkspaceId/);
 assert.match(eventActions,/eq\("workspace_id",activeWorkspaceId\)/);
 assert.match(eventActions,/async function getEditableEvent/);
 assert.match(eventActions,/Select a workspace before managing event records/);
});
test("team and business actions reject workspace IDs outside the active session",()=>{
 assert.match(teamActions,/getActiveWorkspaceId/);
 assert.match(teamActions,/activeWorkspaceId!==workspaceId/);
 assert.match(businessActions,/getActiveWorkspaceId/);
 assert.match(businessActions,/activeWorkspaceId!==workspaceId/);
});
test("client access revocations verify the invite or client is assigned to the active event",()=>{
 assert.match(clientActions,/list_event_client_access/);
 assert.match(clientActions,/This invitation is not part of the active event/);
 assert.match(clientActions,/This client is not assigned to the active event/);
});
test("platform administrator audit and privileged functions require AAL2 and have no direct table access",()=>{
 assert.match(adminRoster,/alter table public\.platform_admin_audit enable row level security/i);
 assert.match(adminRoster,/revoke all on public\.platform_admin_audit from public,anon,authenticated/i);
 assert.equal((adminRoster.match(/not private\.is_platform_admin\(\)/g)||[]).length>=4,true);
 assert.match(adminRoster,/revoke all on function public\.grant_platform_admin/);
 assert.match(adminRoster,/revoke all on function public\.revoke_platform_admin/);
});
test("platform-admin grants require an existing confirmed account and audited reason; revocation protects the last admin",()=>{
 assert.match(adminRoster,/email_confirmed_at is not null/);
 assert.match(adminRoster,/length\(v_reason\)<5 or length\(v_reason\)>500/);
 assert.match(adminRoster,/you cannot revoke your own platform administrator access/i);
 assert.match(adminRoster,/count\(\*\) from public\.platform_admins\)<=1/i);
 assert.match(adminRoster,/insert into public\.platform_admin_audit/);
});
test("administrator grant email validation uses POSIX classes and accepts ordinary address syntax",()=>{
 assert.ok(adminEmailFix.includes("^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$"));
});
test("first-admin bootstrap is manual, exact-identity bound, and one-time",()=>{
 assert.match(bootstrap,/current_user <> 'postgres'/i);
 assert.match(bootstrap,/email_confirmed_at is not null/i);
 assert.match(bootstrap,/v_actual_email<>v_expected_email/i);
 assert.match(bootstrap,/if exists\(select 1 from public\.platform_admins\)/i);
 assert.match(bootstrap,/bootstrap_granted/i);
});
test("admin management page rechecks AAL2 before reading the protected roster",()=>{
 assert.match(adminPage,/rpc\("is_platform_admin"\)/);
 assert.match(adminPage,/redirect\("\/admin\/mfa"\)/);
});
 
test("first-admin bootstrap precedes admin portal MFA enrollment",()=>{
 assert.match(authActions,/has_platform_admin_grant/);
 assert.match(authActions,/if\(isAdmin!==true\)redirect\("\/admin\/mfa"\)/);
 assert.match(adminMfaPage,/has_platform_admin_grant/);
 assert.match(adminMfaPage,/redirect\("\/admin\/sign-in"\)/);
 const grantStep=firstAdminGuide.indexOf("execute the script once in the production SQL editor");
 const signInStep=firstAdminGuide.indexOf("sign in through `/admin/sign-in`");
 assert.ok(grantStep>=0&&signInStep>grantStep);
});
