const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),"utf8");
const migration=read("supabase/migrations/20261220062438_evendia_verified_guest_safety_reports.sql");
const guestAction=read("app/i/[token]/actions.ts");
const guestForm=read("app/i/[token]/guest-safety-report.tsx");
const invitationPage=read("app/i/[token]/live-invitation.tsx");
const publicWebsite=read("app/e/[slug]/page.tsx");
const adminActions=read("app/admin/reports/actions.ts");
const adminQueue=read("app/admin/reports/page.tsx");
const adminDetail=read("app/admin/reports/[reportId]/page.tsx");
const adminControls=read("app/admin/reports/report-controls.tsx");
const adminLayout=read("app/admin/layout.tsx");
const adminHome=read("app/admin/page.tsx");

test("guest safety report and audit tables are RLS-enabled with no browser table grants",()=>{
  for(const table of ["guest_safety_reports","guest_safety_report_audit"]){
    assert.match(migration,new RegExp("create table public\\."+table,"i"));
    assert.match(migration,new RegExp("alter table public\\."+table+" enable row level security","i"));
    assert.match(migration,new RegExp("revoke all on public\\."+table+" from public,anon,authenticated","i"));
  }
  assert.match(migration,/create table private\.guest_safety_report_rate_limits/i);
});

test("guest report submission requires a live invitation token and never stores the raw token",()=>{
  assert.match(migration,/p_token is null or p_token !~ '\^\[A-Za-z0-9_\-\]\{43\}\$'/i);
  assert.match(migration,/i\.token_hash=encode\(extensions\.digest\(p_token,'sha256'\),'hex'\)/i);
  assert.match(migration,/i\.revoked_at is null/i);
  assert.match(migration,/i\.expires_at>now\(\)/i);
  assert.match(migration,/g\.archived_at is null/i);
  assert.match(migration,/e\.archived_at is null/i);
  assert.match(migration,/for update of i/i);
  assert.doesNotMatch(migration,/insert into public\.guest_safety_reports\([^)]*token/i);
});

test("guest report submission is limited per invitation and excluded from the public website",()=>{
  assert.match(migration,/interval '24 hours'/i);
  assert.match(migration,/if v_attempts>2 then/i);
  assert.match(guestForm,/name="token"/);
  assert.match(guestForm,/name="website"/);
  assert.match(guestAction,/submit_guest_safety_report/);
  assert.match(invitationPage,/GuestSafetyReportForm token={token}/);
  assert.match(publicWebsite,/get_public_event_website/);
  assert.doesNotMatch(publicWebsite,/submit_guest_safety_report|p_token/);
});

test("report content is bounded and guests are told who reviews it",()=>{
  assert.match(migration,/char_length\(btrim\(details\)\) between 15 and 2000/i);
  assert.match(guestAction,/details.length<15\|\|details.length>2000/);
  assert.match(guestForm,/Reports go to Evendia's platform team, not the event host/);
});

test("platform report queue, detail and update independently require AAL2",()=>{
  assert.match(migration,/if not private\.is_platform_admin\(\) then/i);
  assert.match(migration,/if v_actor is null or not private\.is_platform_admin\(\) then/i);
  assert.match(migration,/create or replace function public\.list_platform_guest_safety_reports[\s\S]*?security invoker/i);
  assert.match(migration,/create or replace function public\.get_platform_guest_safety_report[\s\S]*?security invoker/i);
  assert.match(migration,/create or replace function public\.update_platform_guest_safety_report[\s\S]*?security invoker/i);
  assert.match(adminActions,/rpc\("is_platform_admin"\)/);
  assert.match(adminActions,/update_platform_guest_safety_report/);
  assert.match(adminQueue,/list_platform_guest_safety_reports/);
  assert.match(adminDetail,/get_platform_guest_safety_report/);
});

test("admin report payload omits guest identity and all review updates are audited without sanctions",()=>{
  const detailFunction=migration.split("create or replace function private.get_platform_guest_safety_report")[1].split("create or replace function public.get_platform_guest_safety_report")[0];
  assert.doesNotMatch(detailFunction,/first_name|last_name|email|phone|invitation_id|guest_id/i);
  assert.match(migration,/insert into public\.guest_safety_report_audit/i);
  assert.match(adminDetail,/does not show the invited guest's name, email, or phone number/);
  assert.match(adminControls,/does not automatically suspend an account, hide an event, or notify the host/);
  assert.doesNotMatch(adminControls,/ban|suspend account|delete event/i);
});

test("platform administrator navigation exposes the guest report review queue",()=>{
  assert.match(adminLayout,/href="\/admin\/reports"/);
  assert.match(adminHome,/href="\/admin\/reports"/);
  assert.match(adminDetail,/GuestSafetyReportControls/);
});
