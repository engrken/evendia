const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=(p)=>readFileSync(path.join(root,p),"utf8");
const migration=read("supabase/migrations/20261220022641_evendia_client_and_platform_portals.sql");
const adminDeny=read("supabase/migrations/20261220022711_evendia_platform_admin_data_api_deny_policy.sql");
const archiveGuard=read("supabase/migrations/20261220022738_evendia_client_archive_access_guard.sql");
const authActions=read("app/auth/actions.ts");
const mfa=read("app/(admin-auth)/admin/mfa/admin-mfa.tsx");
const clientLayout=read("app/client/layout.tsx");
const adminLayout=read("app/admin/layout.tsx");

test("client memberships are event-scoped, self-readable, and not directly writable",()=>{
 assert.match(migration,/create table public\.event_client_members/i);
 assert.match(migration,/alter table public\.event_client_members enable row level security/i);
 assert.match(migration,/revoke all on public\.event_client_members from public, anon, authenticated/i);
 assert.match(migration,/grant select on public\.event_client_members to authenticated/i);
 assert.match(migration,/using \(user_id = \(select auth\.uid\(\)\)\)/i);
});

test("workspace owners and admins alone may grant or revoke a client event",()=>{
 assert.match(migration,/wm\.role in \('owner', 'admin'\)/);
 assert.match(migration,/only the event workspace owner or admin can manage client access/i);
 assert.match(migration,/public\.set_event_client_access[\s\S]*?security invoker/i);
 assert.match(migration,/grant execute on function public\.set_event_client_access\(uuid,uuid,boolean\) to authenticated/i);
});

test("platform administrator grants are isolated from workspace roles and browser table access",()=>{
 assert.match(migration,/create table public\.platform_admins/i);
 assert.match(migration,/revoke all on public\.platform_admins from public, anon, authenticated/i);
 assert.match(migration,/grant select, insert, update, delete on public\.platform_admins to service_role/i);
 assert.match(adminDeny,/for all\s+to anon, authenticated\s+using \(false\)\s+with check \(false\)/i);
});

test("platform administrator authorization requires an explicit grant and AAL2",()=>{
 assert.match(migration,/private\.has_platform_admin_grant\(\)/i);
 assert.match(migration,/auth\.jwt\(\)\s*->>\s*'aal'\) = 'aal2'/i);
 assert.match(migration,/grant execute on function public\.is_platform_admin\(\) to authenticated/i);
 assert.match(mfa,/auth\.mfa\.enroll\(\{[\s\S]*?factorType:"totp"/i);
 assert.match(mfa,/auth\.mfa\.challengeAndVerify/i);
});

test("client event reads are disabled for revoked memberships and archived events",()=>{
 assert.match(archiveGuard,/ecm\.status='active'/i);
 assert.match(archiveGuard,/e\.archived_at is null/i);
 assert.match(archiveGuard,/private\.is_active_event_client\(events\.id\)/i);
 assert.match(clientLayout,/event_client_members/i);
});

test("each portal sign-in is authorized server-side before redirect",()=>{
 assert.match(authActions,/portal==="client"[\s\S]*?event_client_members/i);
 assert.match(authActions,/portal==="admin"[\s\S]*?has_platform_admin_grant/i);
 assert.match(authActions,/redirect\("\/admin\/mfa"\)/);
 assert.match(adminLayout,/rpc\("is_platform_admin"\)/);
});
