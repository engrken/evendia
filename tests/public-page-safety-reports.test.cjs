const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),"utf8");

const migration=read("supabase/migrations/20261220063653_evendia_public_event_website_safety_reports.sql");
const accessFix=read("supabase/migrations/20261220063731_evendia_service_role_private_report_gateway_access.sql");
const edge=read("supabase/functions/submit-public-event-safety-report/index.ts");
const publicForm=read("app/e/public-event-safety-report.tsx");
const publicRoute=read("app/e/[slug]/page.tsx");
const adminActions=read("app/admin/reports/public/actions.ts");
const adminQueue=read("app/admin/reports/public/page.tsx");
const adminDetail=read("app/admin/reports/public/[reportId]/page.tsx");
const adminControls=read("app/admin/reports/public/report-controls.tsx");
const guestQueue=read("app/admin/reports/page.tsx");

test("public event reports and audit tables are private, RLS-enabled and directly inaccessible",()=>{
 for(const table of ["public_event_safety_reports","public_event_safety_report_audit"]){
  assert.match(migration,new RegExp("create table public\\."+table,"i"));
  assert.match(migration,new RegExp("alter table public\\."+table+" enable row level security","i"));
  assert.match(migration,new RegExp("revoke all on public\\."+table+" from public,anon,authenticated","i"));
 }
 assert.match(migration,/create table private\.public_event_safety_report_rate_limits/i);
});

test("public report write RPC can only be executed by the trusted service role",()=>{
 assert.match(migration,/current_setting\('request\.jwt\.claim\.role',true\) is distinct from 'service_role'/i);
 assert.match(migration,/revoke all on function public\.submit_public_event_safety_report\(text,text,text\) from public,anon,authenticated/i);
 assert.match(migration,/grant execute on function public\.submit_public_event_safety_report\(text,text,text\) to service_role/i);
 assert.match(accessFix,/grant usage on schema private to service_role/i);
 assert.doesNotMatch(migration,/grant execute on function public\.submit_public_event_safety_report\(text,text,text\) to (anon|authenticated)/i);
});

test("public report intake resolves only a currently published non-archived event website",()=>{
 assert.match(migration,/from public\.event_websites ew/i);
 assert.match(migration,/ew\.published_slug=p_slug/i);
 assert.match(migration,/ew\.status='published'/i);
 assert.match(migration,/ew\.published_content is not null/i);
 assert.match(migration,/e\.archived_at is null/i);
 assert.match(migration,/for update of ew/i);
});

test("database enforces event-scoped hourly and daily rate limits and bounded report content",()=>{
 assert.ok(migration.includes("char_length(v_details)<15"));
 assert.match(migration,/char_length\(v_details\)>2000/i);
 assert.match(migration,/hourly_attempts>10/i);
 assert.match(migration,/daily_attempts>50/i);
 assert.match(migration,/interval '1 hour'/i);
 assert.match(migration,/date_trunc\('day',now\(\)\)/i);
});

test("Turnstile validation is server-side and binds success to the hostname, action, and event slug",()=>{
 assert.match(edge,/challenges\.cloudflare\.com\/turnstile\/v0\/siteverify/);
 assert.match(edge,/secret:turnstileSecret/);
 assert.match(edge,/response:token/);
 assert.match(edge,/verification\.success!==true/);
 assert.match(edge,/verification\.hostname!==allowedHostname/);
 assert.match(edge,/verification\.action!=="public_event_report"/);
 assert.match(edge,/verification\.cdata!==slug/);
 assert.match(edge,/allowedHostname="evendia\.vercel\.app"/);
 assert.doesNotMatch(edge,/remoteip|x-forwarded-for/i);
});

test("the Edge Function fails closed without the real Turnstile secret or backend credential",()=>{
 assert.match(edge,/if\(!turnstileSecret\|\|!supabaseUrl\|\|!databaseCredential\)/);
 assert.match(edge,/reason:"reporting_not_configured"/);
 assert.match(edge,/EVENDIA_TURNSTILE_SECRET_KEY/);
 assert.match(edge,/SUPABASE_SECRET_KEYS/);
 assert.match(edge,/SUPABASE_SERVICE_ROLE_KEY/);
 assert.match(edge,/if\(databaseCredential\.legacyJwt\)headers\.Authorization/);
 assert.match(edge,/Cache-Control/);
});

test("public browser form only submits after Turnstile and contains no personal-data fields",()=>{
 assert.match(publicForm,/action:"public_event_report"/);
 assert.match(publicForm,/cData:slug/);
 assert.match(publicForm,/sitekey:siteKey/);
 assert.match(publicForm,/if\(!captchaToken\|\|pending\|\|sent\)/);
 assert.match(publicRoute,/NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
 assert.match(publicForm,/Report a concern privately/);
 assert.doesNotMatch(publicForm,/name="(email|phone|name|ip)"/i);
 assert.doesNotMatch(publicForm,/remoteip|x-forwarded-for/i);
 assert.match(publicRoute,/PublicEventSafetyReport/);
});

test("public report queue, detail, and status/priority changes remain AAL2-protected and audited",()=>{
 assert.match(migration,/if not private\.is_platform_admin\(\) then/i);
 assert.match(migration,/if v_actor is null or not private\.is_platform_admin\(\) then/i);
 assert.match(migration,/insert into public\.public_event_safety_report_audit/i);
 assert.match(adminActions,/rpc\("is_platform_admin"\)/);
 assert.match(adminActions,/update_platform_public_event_safety_report/);
 assert.match(adminQueue,/list_platform_public_event_safety_reports/);
 assert.match(adminDetail,/get_platform_public_event_safety_report/);
 assert.match(adminControls,/updatePublicEventSafetyReportAction/);
 assert.match(guestQueue,/admin\/reports\/public/);
});

test("public report payload and review UI do not identify visitors or trigger automatic sanctions",()=>{
 const detail=migration.split("create or replace function private.get_platform_public_event_safety_report")[1]
  .split("create or replace function public.get_platform_public_event_safety_report")[0];
 assert.doesNotMatch(detail,/email|phone|first_name|last_name|ip_address|remoteip/i);
 assert.match(adminDetail,/No visitor identity, contact information, IP address, or Turnstile token is stored/);
 assert.match(adminControls,/No account suspension, event hiding, or host notification is triggered automatically/i);
 assert.doesNotMatch(adminControls,/ban|suspend account|delete event/i);
});
