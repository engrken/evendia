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


const teamAccess=read("supabase/migrations/20261220034548_evendia_workspace_team_access.sql");
const inviteValidation=read("supabase/migrations/20261220034759_evendia_fix_workspace_invite_email_validation.sql");

test("workspace member invitation tables are RLS-protected and not directly accessible to browser roles",()=>{
 assert.match(teamAccess,/create table public\.workspace_member_invites/i);
 assert.match(teamAccess,/create table public\.workspace_member_audit/i);
 assert.match(teamAccess,/alter table public\.workspace_member_invites enable row level security/i);
 assert.match(teamAccess,/alter table public\.workspace_member_audit enable row level security/i);
 assert.match(teamAccess,/revoke all on public\.workspace_member_invites from public,anon,authenticated/i);
 assert.match(teamAccess,/revoke all on public\.workspace_member_audit from public,anon,authenticated/i);
});
test("workspace invitations use a 256-bit bearer token hash, expire, and require the exact confirmed email",()=>{
 assert.match(teamAccess,/gen_random_bytes\(32\)/i);
 assert.match(teamAccess,/extensions\.digest\(convert_to\(v_token,'UTF8'\),'sha256'\)/i);
 assert.match(teamAccess,/interval '30 days'/i);
 assert.match(teamAccess,/u\.email_confirmed_at/i);
 assert.match(teamAccess,/v_invite\.invited_email<>v_user_email/i);
 assert.match(teamAccess,/v_invite\.status<>'pending'/i);
 assert.match(inviteValidation,/workspace_member_invites_invited_email_check/i);
 assert.match(inviteValidation,/\[\.\]/);
});
test("workspace member invitation roles and operations remain least-privilege",()=>{
 assert.match(teamAccess,/p_role not in \('planner','editor','viewer'\)/i);
 assert.match(teamAccess,/wm\.role in \('owner','admin'\)/i);
 assert.match(teamAccess,/owner and admin memberships are protected from removal here/i);
 assert.match(teamAccess,/owner and admin roles cannot be changed through this member screen/i);
 assert.match(teamAccess,/invite_created/);
 assert.match(teamAccess,/invite_accepted/);
 assert.match(teamAccess,/invite_revoked/);
 assert.match(teamAccess,/member_removed/);
 assert.match(teamAccess,/role_updated/);
});
test("anonymous workspace invitation preview returns only a minimal, pending invite summary",()=>{
 const preview=teamAccess.split("create or replace function private_workspace_preview_api.preview_workspace_member_invite")[1]?.split("$function$;")[0]??"";
 assert.ok(preview.length>0);
 assert.match(preview,/workspace_name/);
 assert.match(preview,/invited_role/);
 assert.match(preview,/expires_at/);
 const exposed=preview.match(/jsonb_build_object\(([\s\S]*?)\)\s*into v_preview/i)?.[1]??"";
 assert.ok(exposed.length>0,"Expected a minimal JSON preview payload");
 assert.doesNotMatch(exposed,/invited_email|token_hash|created_by|user_id|workspace_id/i);
 assert.match(teamAccess,/grant execute on function private_workspace_preview_api\.preview_workspace_member_invite\(text\)\s+to anon,authenticated/i);
});
