const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd(),read=p=>readFileSync(path.join(root,p),"utf8");
const migration=read("supabase/migrations/20261220100707_evendia_guest_client_data_rights_requests.sql");
const guestActions=read("app/i/[token]/actions.ts");
const guestForm=read("app/i/[token]/guest-data-rights-request.tsx");
const invitation=read("app/i/[token]/live-invitation.tsx");
const clientActions=read("app/client/privacy/actions.ts");
const clientPage=read("app/client/privacy/page.tsx");
const clientLayout=read("app/client/layout.tsx");
const organizerPage=read("app/dashboard/privacy-requests/page.tsx");
const organizerActions=read("app/dashboard/privacy-requests/actions.ts");
const adminPage=read("app/admin/privacy-requests/page.tsx");
const adminActions=read("app/admin/privacy-requests/actions.ts");

test("request and audit tables have RLS and no direct browser access",()=>{
 for(const table of ["event_data_rights_requests","event_data_rights_request_audit"]){
  assert.match(migration,new RegExp("alter table public\\."+table+" enable row level security","i"));
  assert.match(migration,new RegExp("revoke all on public\\."+table+" from public,anon,authenticated","i"));
 }
 assert.match(migration,/create table private\.event_data_rights_request_rate_limits/i);
 assert.match(migration,/revoke all on private\.event_data_rights_request_rate_limits from public,anon,authenticated/i);
});

test("guest requests require a live invitation, token hashing, and rate limits",()=>{
 assert.match(migration,/i\.token_hash=encode\(extensions\.digest\(p_token,'sha256'\),'hex'\)/i);
 assert.match(migration,/i\.revoked_at is null and i\.expires_at>now\(\)/i);
 assert.match(migration,/g\.archived_at is null and e\.archived_at is null/i);
 assert.match(migration,/if v_attempts>2 then/i);
 assert.match(migration,/interval '24 hours'/i);
 assert.doesNotMatch(migration,/insert into public\.event_data_rights_requests\([^)]*token/i);
 assert.doesNotMatch(migration,/insert into public\.event_data_rights_requests\([^)]*(email|phone|ip_address)/i);
 assert.match(guestActions,/submit_guest_data_rights_request/);
 assert.match(guestForm,/name="token"/);
 assert.match(invitation,/GuestDataRightsRequestForm token=\{token\}/);
});

test("client requests require active event-client assignments and can be withdrawn",()=>{
 assert.match(migration,/ecm\.user_id=v_actor and ecm\.status='active'/i);
 assert.match(migration,/You do not have active client access to this event/i);
 assert.match(migration,/get_my_client_data_rights_requests/);
 assert.match(migration,/withdraw_my_client_data_rights_request/);
 assert.match(clientActions,/submit_client_data_rights_request/);
 assert.match(clientActions,/withdraw_my_client_data_rights_request/);
 assert.match(clientPage,/get_my_client_data_rights_requests/);
 assert.match(clientLayout,/href="\/client\/privacy"/);
});

test("guest requests are limited to owner/admin members of the scoped workspace",()=>{
 assert.match(migration,/wm\.workspace_id=p_workspace_id and wm\.user_id=v_actor and wm\.role in \('owner','admin'\)/i);
 assert.match(migration,/wm\.workspace_id=v_request\.workspace_id and wm\.user_id=v_actor and wm\.role in \('owner','admin'\)/i);
 assert.match(migration,/insert into public\.event_data_rights_request_audit/i);
 assert.match(organizerPage,/get_workspace_guest_data_rights_requests/);
 assert.match(organizerActions,/update_workspace_guest_data_rights_request/);
});

test("platform queue and decisions independently require AAL2 and are audited",()=>{
 assert.match(migration,/if not private\.is_platform_admin\(\) then/i);
 assert.match(migration,/if v_actor is null or not private\.is_platform_admin\(\) then/i);
 assert.match(migration,/review_platform_event_data_rights_request/);
 assert.match(adminPage,/list_platform_event_data_rights_requests/);
 assert.match(adminActions,/rpc\("is_platform_admin"\)/);
 assert.match(adminActions,/review_platform_event_data_rights_request/);
 assert.match(migration,/old_platform_status,new_platform_status,note/i);
});

test("the new workflow never executes data disclosure, deletion, or retention purges",()=>{
 assert.doesNotMatch(migration,/delete from public\.(events|event_guests|event_invitations|event_data_rights_requests)/i);
 assert.doesNotMatch(migration,/create or replace function (private|public)\.[^\n]*(export|purge|erase_data)/i);
 assert.match(guestForm,/does not automatically reveal or delete records/);
 assert.match(clientActions,/does not automatically disclose or delete information/);
});

test("organizer and platform review calls match the deployed requester-response RPC signatures",()=>{
 const organizerUi=read("app/dashboard/privacy-requests/guest-request-manager.tsx");
 const platformUi=read("app/admin/privacy-requests/platform-request-controls.tsx");
 const guestPage=read("app/i/[token]/page.tsx");
 const guestUi=read("app/i/[token]/guest-data-rights-request.tsx");
 const clientUi=read("app/client/privacy/client-data-rights-manager.tsx");
 assert.match(organizerActions,/p_response:response/);
 assert.match(adminActions,/p_response:response/);
 assert.match(organizerUi,/name="response"/);
 assert.match(platformUi,/name="response"/);
 assert.match(guestPage,/get_guest_data_rights_requests/);
 assert.match(guestUi,/organizer_response/);
 assert.match(guestUi,/platform_response/);
 assert.match(clientUi,/platform_response/);
});
