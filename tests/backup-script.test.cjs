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
  assert.match(source, /--db-url/);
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
