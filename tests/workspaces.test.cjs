const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),"utf8");
const migration=read("supabase/migrations/20261220041508_evendia_workspace_ownership_transfer.sql");
const lockOrder=read("supabase/migrations/20261220042157_evendia_workspace_transfer_lock_order.sql");
const workspaceContext=read("lib/supabase/workspace-context.ts");
const data=read("lib/supabase/data.ts");
const dashboardLayout=read("app/dashboard/layout.tsx");
const shell=read("app/dashboard/dashboard-shell.tsx");
const workspaceActions=read("app/dashboard/workspaces/actions.ts");
const eventActions=read("app/dashboard/actions.ts");
const teamPage=read("app/dashboard/team/page.tsx");
const teamActions=read("app/dashboard/team/actions.ts");
const businessPage=read("app/dashboard/business/page.tsx");
const ownershipPage=read("app/dashboard/ownership/page.tsx");

test("one active owner is enforced per workspace",()=>{
 assert.match(migration,/create unique index if not exists workspace_members_one_owner_per_workspace_uq[\s\S]*?where role='owner'/i);
});
test("ownership requests require the current owner, an existing member, and explicit recipient acceptance",()=>{
 assert.match(migration,/only the current workspace owner can propose an ownership transfer/i);
 assert.match(migration,/the selected recipient must already be a non-owner member/i);
 assert.match(migration,/target_user_id=v_actor/i);
 assert.match(migration,/set role='admin'[\s\S]*?set role='owner'/i);
 assert.match(migration,/interval '7 days'/i);
});
test("ownership transfer records cannot be accessed directly and all public operations are authenticated-only",()=>{
 assert.match(migration,/alter table public\.workspace_ownership_transfers enable row level security/i);
 assert.match(migration,/revoke all on public\.workspace_ownership_transfers from public,anon,authenticated/i);
 assert.match(migration,/revoke all on function public\.accept_workspace_ownership_transfer[\s\S]*?from public,anon,authenticated/i);
});
test("transfer creation and acceptance use the same lock order",()=>{
 assert.match(lockOrder,/from public\.workspace_ownership_transfers t[\s\S]*?for update;[\s\S]*?from public\.workspaces w[\s\S]*?for update/i);
});
test("active workspace selection is membership-validated and stored in an HttpOnly cookie",()=>{
 assert.match(workspaceContext,/ACTIVE_WORKSPACE_COOKIE/);
 assert.match(workspaceContext,/workspaceIds\.includes\(requested\)/);
 assert.match(workspaceContext,/httpOnly:true/);
 assert.match(workspaceContext,/sameSite:"lax"/);
 assert.match(dashboardLayout,/resolveActiveWorkspaceId/);
 assert.match(shell,/switchActiveWorkspaceAction/);
 assert.match(workspaceActions,/from\("workspace_members"\)/);
});
test("event lists, event details, and new event creation use the active workspace",()=>{
 assert.match(data,/getActiveWorkspaceId/);
 assert.match(data,/eq\("workspace_id",workspaceId\)/);
 assert.match(eventActions,/getActiveWorkspaceId/);
 assert.match(eventActions,/setActiveWorkspaceCookie/);
});
test("team and business verification screens use the selected workspace",()=>{
 assert.match(teamPage,/resolveActiveWorkspaceId/);
 assert.match(teamPage,/memberships\.find/);
 assert.match(businessPage,/resolveActiveWorkspaceId/);
 assert.match(businessPage,/memberships\.find/);
});
test("ownership offers verify the signed-in user before calling protected transfer RPCs",()=>{
 assert.match(ownershipPage,/auth\.getClaims\(\)/);
 assert.match(ownershipPage,/redirect\("\/auth\/sign-in"\)/);
});
test("ownership transfer controls are offered only to the current owner",()=>{
 assert.match(teamPage,/workspace\.role==="owner"/);
 assert.match(teamActions,/create_workspace_ownership_transfer/);
});
