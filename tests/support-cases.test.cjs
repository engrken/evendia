const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),"utf8");

const migration=read("supabase/migrations/20261220060131_evendia_support_and_moderation_cases.sql");
const auditFix=read("supabase/migrations/20261220060443_evendia_support_priority_audit_fix.sql");
const workspaceGuard=read("supabase/migrations/20261220060646_evendia_support_client_workspace_detail_guard.sql");
const actions=read("app/support/actions.ts");
const components=read("app/support/support-components.tsx");
const organizerPage=read("app/dashboard/support/page.tsx");
const clientPage=read("app/client/support/page.tsx");
const adminActions=read("app/admin/support/actions.ts");
const adminQueue=read("app/admin/support/page.tsx");
const adminCase=read("app/admin/support/[caseId]/page.tsx");
const organizerNav=read("app/dashboard/dashboard-shell.tsx");
const clientLayout=read("app/client/layout.tsx");
const adminLayout=read("app/admin/layout.tsx");
const adminHome=read("app/admin/page.tsx");

test("support case, message, and audit tables use restricted RLS-only access",()=>{
  for(const table of ["support_cases","support_case_messages","support_case_audit"]){
    assert.match(migration,new RegExp("create table public\\."+table,"i"));
    assert.match(migration,new RegExp("alter table public\\."+table+" enable row level security","i"));
    assert.match(migration,new RegExp("revoke all on public\\."+table+" from public,anon,authenticated","i"));
  }
});

test("support case creation requires a signed-in requester and verifies workspace or assigned-event access",()=>{
  assert.match(migration,/if v_actor is null then raise exception 'Authentication required'/i);
  assert.match(migration,/private\.is_active_event_client\(p_event_id\)/i);
  assert.match(migration,/wm\.workspace_id=v_workspace_id and wm\.user_id=v_actor/i);
  assert.match(migration,/v_workspace_id<>v_event_workspace_id/i);
  assert.match(migration,/e\.archived_at is null/i);
  assert.match(actions,/create_support_case/);
});

test("requester inbox is limited to their own cases and public messages",()=>{
  assert.match(migration,/where c\.requester_id=v_actor/i);
  assert.match(migration,/sm\.case_id=c\.id and not sm\.is_internal/i);
  assert.match(migration,/c\.requester_id=v_actor or v_is_admin/i);
  assert.match(migration,/v_is_admin or not m\.is_internal/i);
  assert.ok(workspaceGuard.includes("workspace_id=c.workspace_id and wm.user_id=v_actor"));
  assert.match(workspaceGuard,/then w\.name else null end/i);
});

test("internal notes require platform-admin AAL2 and are not exposed to requesters",()=>{
  assert.match(migration,/if p_internal and not v_is_admin then/i);
  assert.match(migration,/private\.is_platform_admin\(\)/i);
  assert.match(migration,/author_role in \('requester','platform_admin'\)/i);
  assert.match(components,/message\.is_internal/);
  assert.match(adminActions,/p_internal:internal/);
});

test("administrator status and priority moderation is AAL2-only and audited",()=>{
  assert.match(migration,/if v_actor is null or not private\.is_platform_admin\(\) then/i);
  assert.match(migration,/old_status,new_status,note/i);
  assert.match(migration,/old_priority,new_priority,note/i);
  assert.match(auditFix,/old_priority,new_priority,note/i);
  assert.match(adminActions,/supabase\.rpc\("is_platform_admin"\)/);
  assert.match(adminActions,/update_support_case/);
});

test("public support RPC wrappers are SECURITY INVOKER and authenticated-only",()=>{
  assert.equal((migration.match(/language sql security invoker set search_path=/gi)||[]).length,6);
  assert.match(migration,/revoke all on function public\.list_platform_support_cases\(text,integer\) from public,anon,authenticated/i);
  assert.match(migration,/grant execute on function public\.list_platform_support_cases\(text,integer\) to authenticated/i);
});

test("organizer, client, and platform portals have in-app support entry points",()=>{
  assert.match(organizerNav,/href:"\/dashboard\/support"/);
  assert.match(clientLayout,/href="\/client\/support"/);
  assert.match(adminLayout,/href="\/admin\/support"/);
  assert.match(adminHome,/href="\/admin\/support"/);
  assert.match(organizerPage,/NewSupportCaseForm/);
  assert.match(clientPage,/NewSupportCaseForm/);
  assert.match(adminQueue,/list_platform_support_cases/);
  assert.match(adminCase,/AdminSupportControls/);
});

test("support remains in-app and does not depend on SMTP or public registration",()=>{
  assert.match(components,/This inbox is in-app only/);
  assert.doesNotMatch(actions,/sendEmail|sendMail|smtp/i);
  assert.doesNotMatch(components,/fetch\(|XMLHttpRequest/);
});

test("support migrations do not add hard-delete or broad data exposure operations",()=>{
  assert.doesNotMatch(migration,/\bdelete\s+from\b|\btruncate\b|\bdrop\s+table\b/i);
  assert.doesNotMatch(migration,/grant\s+(select|insert|update|delete)\s+on\s+public\.support_/i);
});
