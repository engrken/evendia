const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const source = readFileSync(path.join(process.cwd(), "scripts/backup/create-supabase-backup.mjs"), "utf8");

test("full-project backup keeps output outside the repository and requires encrypted storage", () => {
  assert.match(source, /EVENDIA_BACKUP_ROOT/);
  assert.match(source, /isInside\(repositoryRoot, backupRoot\)/);
  assert.match(source, /encrypted local volume/);
});

test("full-project backup exports roles, schema, data, and the migration ledger", () => {
  for (const value of ["roles.sql", "schema.sql", "data.sql", "history_schema.sql", "history_data.sql"]) {
    assert.ok(source.includes(value), "missing backup component: " + value);
  }
  assert.equal(source.split('\"--remote=\" + DATABASE_URL').length - 1, 5);
  assert.doesNotMatch(source, /--db-url/);
});

test("full-project backup refuses an incomplete Auth dump", () => {
  assert.ok(source.includes("auth\\.users"), "Auth dump guard must inspect the auth.users COPY statement");
  assert.match(source, /authUsers\) > 0 && !authCopyPresent/);
});

test("full-project backup copies every listed bucket and fails on object-count mismatch", () => {
  assert.match(source, /storage\.objects/);
  assert.match(source, /"storage", "cp"/);
  assert.match(source, /localFiles\.length !== expectedCount/);
  assert.match(source, /sha256: await hashFile/);
});

test("full-project backup encrypts and verifies its archive before reporting success", () => {
  assert.match(source, /--cipher-algo", "AES256"/);
  assert.match(source, /--decrypt/);
  assert.match(source, /tar", \["-tzf"/);
  assert.match(source, /\.sha256/);
});


const restoreSource = readFileSync(
  path.join(process.cwd(), "supabase/operations/restore-managed-supabase-objects.sql"),
  "utf8",
);

test("restore helper recreates the auth profile trigger and all three Evendia buckets", () => {
  assert.match(restoreSource, /on_auth_user_created_evendia/);
  assert.match(restoreSource, /public\.handle_new_evendia_user\(\)/);
  for (const bucket of [
    "evendia-event-media",
    "evendia-public-event-media",
    "evendia-business-verification",
  ]) {
    assert.ok(restoreSource.includes(bucket), "missing restored bucket: " + bucket);
  }
});

test("restore helper recreates all eight Storage policies without replaying application migrations", () => {
  assert.equal((restoreSource.match(/create policy /gi) || []).length, 8);
  for (const policy of [
    "evendia_event_media_select",
    "evendia_event_media_insert",
    "evendia_event_media_delete",
    "evendia_public_event_media_insert",
    "evendia_public_event_media_delete",
    "evendia_business_verification_upload",
    "evendia_business_verification_read",
    "evendia_business_verification_delete",
  ]) {
    assert.ok(restoreSource.includes(policy), "missing restored policy: " + policy);
  }
  assert.match(restoreSource, /current_user <> 'postgres'/);
  assert.doesNotMatch(restoreSource, /drop table|delete from storage\.objects/i);
});

test("backup manifest counts every current public Evendia application table", () => {
  assert.match(source, /'publicTables', json_build_object/);
  for (const table of [
    "profiles",
    "event_websites",
    "event_guest_audit",
    "event_seating_charts",
    "event_seating_tables",
    "event_seating_assignments",
    "event_seating_versions",
    "event_seating_change_batches",
    "event_seating_change_log",
    "event_client_members",
    "platform_admins",
    "event_client_invites",
    "workspace_member_invites",
    "workspace_member_audit",
    "workspace_business_verifications",
    "workspace_business_documents",
    "workspace_business_verification_audit",
    "workspace_ownership_transfers",
    "platform_admin_audit",
  ]) {
    assert.ok(source.includes("public." + table), "missing inventory count for " + table);
  }
});


const recoveryRunbook = readFileSync(
  path.join(process.cwd(), "docs/BACKUP_AND_RECOVERY.md"),
  "utf8",
);

test("restore runbook revokes target default browser privileges before schema import", () => {
  const schemaImport = recoveryRunbook.indexOf("--file schema.sql");
  assert.ok(schemaImport > 0, "schema restore step must be documented");
  for (const statement of [
    "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;",
    "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;",
    "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;",
  ]) {
    const index = recoveryRunbook.indexOf(statement);
    assert.ok(index >= 0 && index < schemaImport, "missing or late default-privilege reset: " + statement);
  }
});
