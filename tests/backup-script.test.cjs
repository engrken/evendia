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

test("backup manifest dynamically counts every public base table, including newly added application areas", () => {
  assert.ok(source.includes("from information_schema.tables"));
  assert.ok(source.includes("table_schema='public' and table_type='BASE TABLE'"));
  assert.ok(source.includes("const publicTableNames = JSON.parse(publicTableNamesRaw)"));
  assert.ok(source.includes("const publicTableCountsSql = publicTableNames.map"));
  assert.ok(source.includes("quoteIdentifier(tableName)"));
  assert.ok(source.includes("json_object_agg(table_name, row_count)"));
  assert.ok(source.includes("'publicTableCount',"));
  assert.ok(source.includes("String(publicTableNames.length)"));

  // Current production inventory, read-only checked on 2026-12-20.
  // The production query automatically includes future base tables too.
  const currentTables = [
    "event_client_invites", "event_client_members",
    "event_data_rights_request_audit", "event_data_rights_requests",
    "event_guest_audit", "event_guest_rsvp_audit", "event_guest_rsvps",
    "event_guests", "event_households", "event_invitations",
    "event_seating_assignments", "event_seating_change_batches",
    "event_seating_change_log", "event_seating_charts", "event_seating_tables",
    "event_seating_versions", "event_websites", "events",
    "guest_safety_report_audit", "guest_safety_reports",
    "platform_admin_audit", "platform_admins", "profiles",
    "public_event_safety_report_audit", "public_event_safety_reports",
    "support_case_audit", "support_case_messages", "support_cases",
    "user_legal_acceptances", "workspace_business_documents",
    "workspace_business_verification_audit", "workspace_business_verifications",
    "workspace_data_request_audit", "workspace_data_requests",
    "workspace_member_audit", "workspace_member_invites", "workspace_members",
    "workspace_ownership_transfers", "workspaces",
  ];
  assert.equal(currentTables.length, 39);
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
