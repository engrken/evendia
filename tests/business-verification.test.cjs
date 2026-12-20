const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),"utf8");
const migration=read("supabase/migrations/20261220040442_evendia_business_verification_and_admin_tools.sql");
const tenantForm=read("app/dashboard/business/verification-form.tsx");
const tenantPage=read("app/dashboard/business/page.tsx");
const tenantActions=read("app/dashboard/business/actions.ts");
const adminLayout=read("app/admin/layout.tsx");
const review=read("app/admin/actions.ts");

test("business identity, document metadata, and verification decisions have separate auditable records",()=>{
 assert.match(migration,/create table public\.workspace_business_verifications/i);
 assert.match(migration,/create table public\.workspace_business_documents/i);
 assert.match(migration,/create table public\.workspace_business_verification_audit/i);
 assert.match(migration,/action in \([\s\S]*?'submitted'[\s\S]*?'verified'[\s\S]*?'needs_information'[\s\S]*?'rejected'/i);
});

test("business evidence is stored in a private restricted bucket",()=>{
 assert.match(migration,/evendia-business-verification'[\s\S]*?false[\s\S]*?10485760/i);
 assert.match(migration,/application\/pdf[\s\S]*?image\/jpeg[\s\S]*?image\/png/i);
 assert.match(migration,/create policy evendia_business_verification_upload[\s\S]*?for insert to authenticated/i);
 assert.match(migration,/create policy evendia_business_verification_read[\s\S]*?for select to authenticated/i);
 assert.match(migration,/private_workspace_verify\.can_read_object\(name\)/i);
});

test("business tables deny direct Data API access and expose only guarded RPC functions",()=>{
 assert.match(migration,/revoke all on public\.workspace_business_verifications from public, anon, authenticated/i);
 assert.match(migration,/revoke all on public\.workspace_business_documents from public, anon, authenticated/i);
 assert.match(migration,/revoke all on public\.workspace_business_verification_audit from public, anon, authenticated/i);
 assert.match(migration,/grant execute on function public\.review_workspace_business_verification[\s\S]*?to authenticated/i);
});

test("tenant submission requires owner or admin, required fields, at least one document, and reviewable status",()=>{
 assert.match(migration,/can_manage_workspace\(p_workspace_id\)/i);
 assert.match(migration,/v_document_count < 1/i);
 assert.match(migration,/status in \('draft','needs_information','rejected'\)/i);
 assert.match(tenantActions,/workspaceManager\(workspaceId\)/);
 assert.match(tenantForm,/Upload up to five files/i);
});

test("platform directory, document review, and decisions re-check platform AAL2",()=>{
 assert.match(migration,/private\.is_platform_admin\(\)/i);
 assert.match(migration,/platform administrator AAL2 verification required/i);
 assert.match(migration,/reviewed_by=auth\.uid\(\)/i);
 assert.match(adminLayout,/rpc\("is_platform_admin"\)/);
 assert.match(review,/rpc\("is_platform_admin"\)/);
});

test("tenant UI does not claim verification until an administrator approves it",()=>{
 assert.match(tenantForm,/status==="verified"/);
 assert.match(tenantForm,/No numeric score is assigned from document upload alone/i);
 assert.match(tenantPage,/not a government certification/i);
});
