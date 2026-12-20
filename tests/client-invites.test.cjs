const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=(p)=>readFileSync(path.join(root,p),"utf8");
const migration=read("supabase/migrations/20261220024331_evendia_manual_client_invites.sql");
const indexMigration=read("supabase/migrations/20261220024356_evendia_client_access_fk_indexes.sql");
const previewMigration=read("supabase/migrations/20261220024952_evendia_client_invite_public_preview_api.sql");
const cryptoFix=read("supabase/migrations/20261220025124_evendia_qualify_pgcrypto_client_invites.sql");
const authActions=read("app/auth/actions.ts");
const organizerActions=read("app/dashboard/events/[eventId]/clients/actions.ts");
const organizerPage=read("app/dashboard/events/[eventId]/clients/page.tsx");
const invitePage=read("app/client-invites/[token]/page.tsx");
const inviteAction=read("app/client-invites/[token]/actions.ts");
const inviteManager=read("app/dashboard/events/[eventId]/clients/client-access-manager.tsx");

test("client invite storage is private and token material is hashed",()=>{
 assert.match(migration,/create table public\.event_client_invites/i);
 assert.match(migration,/enable row level security/i);
 assert.match(migration,/revoke all on public\.event_client_invites from public,anon,authenticated/i);
 assert.match(migration,/token_hash bytea not null unique/i);
 assert.match(migration,/digest\(convert_to\(v_token,'UTF8'\),'sha256'\)/i);
 assert.match(migration,/gen_random_bytes\(32\)/i);
});

test("client invite creation is restricted to event workspace owners and admins",()=>{
 assert.match(migration,/private\.can_manage_event_client_access\(p_event_id\)/i);
 assert.match(migration,/wm\.role in \('owner','admin'\)/i);
 assert.match(migration,/update public\.event_client_invites set status='revoked'/i);
 assert.match(migration,/interval '30 days'/i);
 assert.match(organizerActions,/rpc\("create_event_client_invite"/i);
 assert.match(organizerActions,/rpc\("revoke_event_client_invite"/i);
});

test("client invite acceptance requires the invited verified email and a live pending link",()=>{
 assert.match(migration,/u\.email_confirmed_at/i);
 assert.match(migration,/v_invite\.invited_email<>v_user_email/i);
 assert.match(migration,/v_invite\.status<>'pending'/i);
 assert.match(migration,/v_invite\.expires_at<=now\(\)/i);
 assert.match(migration,/e\.archived_at is null/i);
 assert.match(migration,/status='accepted',accepted_by=v_user_id/i);
});

test("client invitation preview reveals only event brief fields, not the invited email",()=>{
 const previewFunction=migration.split("create or replace function private.preview_event_client_invite")[1]?.split("$$;")[0]??"";
 assert.ok(previewFunction.length>0,"Expected the private preview function definition");
 assert.match(previewFunction,/event_title/);
 assert.match(previewFunction,/event_kind/);
 assert.match(previewFunction,/venue/);
 assert.doesNotMatch(previewFunction,/invited_email/i);
 assert.match(migration,/grant execute on function public\.preview_event_client_invite\(text\) to anon,authenticated/i);
 assert.match(invitePage,/rpc\("preview_event_client_invite"/i);
});

test("anonymous invitation preview uses a dedicated non-exposed schema and grants no other invite access",()=>{
 assert.match(previewMigration,/create schema if not exists private_client_api/i);
 assert.match(previewMigration,/revoke all on schema private_client_api from public, anon, authenticated/i);
 assert.match(previewMigration,/grant usage on schema private_client_api to anon, authenticated/i);
 assert.match(previewMigration,/security definer[\s\S]*?set search_path = ''/i);
 assert.match(previewMigration,/grant execute on function private_client_api\.preview_event_client_invite\(text\) to anon, authenticated/i);
 assert.match(previewMigration,/revoke execute on function private\.preview_event_client_invite\(text\) from anon/i);
 assert.match(previewMigration,/public\.preview_event_client_invite[\s\S]*?security invoker/i);
});

test("pgcrypto functions are explicitly schema-qualified with an empty search path",()=>{
 assert.match(cryptoFix,/extensions\.gen_random_bytes\(32\)/i);
 assert.match(cryptoFix,/extensions\.digest\(/i);
 assert.match(cryptoFix,/set search_path=''/i);
});

test("client sign-in preserves only a validated invite path and does not bypass claim authorization",()=>{
 assert.match(authActions,/safeClientInvitePath/);
 assert.match(authActions,/\^\\\/client-invites\\\//);
 assert.match(authActions,/redirect\(nextPath\)/);
 assert.match(inviteAction,/rpc\("claim_event_client_invite"/i);
});

test("organizer client access UI lists active members, pending invites, and revoke actions",()=>{
 assert.match(organizerPage,/rpc\("list_event_client_access"/i);
 assert.match(inviteManager,/revokeClientInviteAction/);
 assert.match(inviteManager,/revokeClientAccessAction/);
 assert.match(inviteManager,/navigator\.clipboard\.writeText/);
 assert.match(inviteManager,/shown only once/i);
});

test("new client access foreign keys have supporting indexes",()=>{
 assert.match(indexMigration,/event_client_invites_created_by_idx/i);
 assert.match(indexMigration,/event_client_invites_accepted_by_idx/i);
 assert.match(indexMigration,/event_client_members_granted_by_idx/i);
 assert.match(indexMigration,/event_client_members_revoked_by_idx/i);
});
