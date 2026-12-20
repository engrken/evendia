#!/usr/bin/env node
/**
 * Evendia full-project backup helper.
 * Requires SUPABASE_DB_URL; optional EVENDIA_BACKUP_ROOT and EVENDIA_SUPABASE_PROJECT_REF.
 * The encrypted archive is written outside the repository.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_REF = process.env.EVENDIA_SUPABASE_PROJECT_REF || "ydkspmhsxxmndbtsiohb";
const DATABASE_URL = process.env.SUPABASE_DB_URL;
const BUCKET_PREFIX = "ss:///";

function fail(message) { throw new Error(message); }

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", windowsHide: true, ...options });
  if (result.error) fail(command + " could not start: " + result.error.message);
  if (result.status !== 0) fail(command + " failed with exit code " + (result.status ?? "unknown") + ".");
}

function capture(command, args) {
  const result = spawnSync(command, args, {
    encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], windowsHide: true,
  });
  if (result.error) fail(command + " could not start: " + result.error.message);
  if (result.status !== 0) fail(command + " failed with exit code " + (result.status ?? "unknown") + ".");
  return (result.stdout || "").trim();
}

function isInside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith(".." + path.sep) && relative !== ".." && !path.isAbsolute(relative));
}

async function hashFile(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

async function fileContainsPattern(filePath, pattern) {
  let tail = "";
  for await (const chunk of createReadStream(filePath, { encoding: "utf8" })) {
    const value = tail + chunk;
    if (pattern.test(value)) return true;
    tail = value.slice(-256);
  }
  return false;
}

async function walkFiles(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    const relative = prefix ? prefix + "/" + entry.name : entry.name;
    if (entry.isDirectory()) files.push(...await walkFiles(absolute, relative));
    else if (entry.isFile()) files.push({ absolute, relative });
  }
  return files;
}

async function main() {
  if (!DATABASE_URL || !/^postgres(ql)?:\/\//i.test(DATABASE_URL)) {
    fail("Set SUPABASE_DB_URL to the production Postgres connection string in this terminal session.");
  }
  if (!/^[a-z0-9]{20}$/.test(PROJECT_REF)) fail("Invalid EVENDIA_SUPABASE_PROJECT_REF.");

  const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
  const repositoryRoot = path.resolve(scriptDirectory, "../..");
  if (!process.env.EVENDIA_BACKUP_ROOT) {
    fail("Set EVENDIA_BACKUP_ROOT to a BitLocker-encrypted drive or other encrypted local volume before creating a backup.");
  }
  const backupRoot = path.resolve(process.env.EVENDIA_BACKUP_ROOT);
  if (isInside(repositoryRoot, backupRoot)) {
    fail("Backup output must be outside the Git repository. Use a secure drive or folder outside the checkout.");
  }

  // Verify every external utility before creating the staging directory.
  for (const utility of ["supabase", "psql", "tar", "gpg"]) capture(utility, ["--version"]);

  await mkdir(backupRoot, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const staging = await mkdtemp(path.join(backupRoot, ".evendia-" + timestamp + "-"));
  const archivePath = path.join(backupRoot, "evendia-full-" + timestamp + ".tar.gz");
  const encryptedPath = archivePath + ".gpg";
  const verifyPath = path.join(backupRoot, ".verify-" + timestamp + ".tar.gz");
  let encryptionComplete = false;

  try {
    const databaseDirectory = path.join(staging, "database");
    const storageDirectory = path.join(staging, "storage");
    await mkdir(databaseDirectory, { recursive: true });
    await mkdir(storageDirectory, { recursive: true });

    const cliVersion = capture("supabase", ["--version"]);
    const postgresClientVersion = capture("psql", ["--version"]);
    const inventorySql = [
      "select json_build_object(",
      "'capturedAt', now(),",
      "'authUsers', (select count(*) from auth.users),",
      "'workspaces', (select count(*) from public.workspaces),",
      "'workspaceMembers', (select count(*) from public.workspace_members),",
      "'events', (select count(*) from public.events),",
      "'guests', (select count(*) from public.event_guests),",
      "'households', (select count(*) from public.event_households),",
      "'invitations', (select count(*) from public.event_invitations),",
      "'rsvps', (select count(*) from public.event_guest_rsvps),",
      "'rsvpAudit', (select count(*) from public.event_guest_rsvp_audit),",
      "'publicTables', json_build_object(",
      "'profiles', (select count(*) from public.profiles),",
      "'eventWebsites', (select count(*) from public.event_websites),",
      "'guestAudit', (select count(*) from public.event_guest_audit),",
      "'seatingCharts', (select count(*) from public.event_seating_charts),",
      "'seatingTables', (select count(*) from public.event_seating_tables),",
      "'seatingAssignments', (select count(*) from public.event_seating_assignments),",
      "'seatingVersions', (select count(*) from public.event_seating_versions),",
      "'seatingChangeBatches', (select count(*) from public.event_seating_change_batches),",
      "'seatingChangeLog', (select count(*) from public.event_seating_change_log),",
      "'clientMembers', (select count(*) from public.event_client_members),",
      "'platformAdmins', (select count(*) from public.platform_admins),",
      "'clientInvites', (select count(*) from public.event_client_invites),",
      "'workspaceInvites', (select count(*) from public.workspace_member_invites),",
      "'workspaceMemberAudit', (select count(*) from public.workspace_member_audit),",
      "'businessVerifications', (select count(*) from public.workspace_business_verifications),",
      "'businessDocuments', (select count(*) from public.workspace_business_documents),",
      "'businessVerificationAudit', (select count(*) from public.workspace_business_verification_audit),",
      "'ownershipTransfers', (select count(*) from public.workspace_ownership_transfers),",
      "'platformAdminAudit', (select count(*) from public.platform_admin_audit)",
      "),",
      "'buckets', (select coalesce(json_agg(json_build_object(",
      "'id', b.id, 'public', b.public, 'fileSizeLimit', b.file_size_limit,",
      "'allowedMimeTypes', b.allowed_mime_types,",
      "'objectCount', (select count(*) from storage.objects o where o.bucket_id = b.id)",
      ") order by b.id), '[]'::json) from storage.buckets b)",
      ")::text;"
    ].join(" ");
    const inventoryRaw = capture("psql", [
      DATABASE_URL, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", inventorySql,
    ]);
    const inventory = JSON.parse(inventoryRaw);

    // The Supabase CLI logical backup is split into roles, schema, and data.
    run("supabase", [
      "db", "dump", "--remote=" + DATABASE_URL,
      "-f", path.join(databaseDirectory, "roles.sql"), "--role-only",
    ]);
    run("supabase", [
      "db", "dump", "--remote=" + DATABASE_URL,
      "-f", path.join(databaseDirectory, "schema.sql"),
    ]);
    // The CLI's migration history is maintained in its own schema and is not
    // included in the normal application schema/data exports.
    run("supabase", [
      "db", "dump", "--remote=" + DATABASE_URL,
      "-f", path.join(databaseDirectory, "history_schema.sql"),
      "--schema", "supabase_migrations",
    ]);
    run("supabase", [
      "db", "dump", "--remote=" + DATABASE_URL,
      "-f", path.join(databaseDirectory, "history_data.sql"),
      "--use-copy", "--data-only",
      "--schema", "supabase_migrations",
    ]);
    run("supabase", [
      "db", "dump", "--remote=" + DATABASE_URL,
      "-f", path.join(databaseDirectory, "data.sql"),
      "--use-copy", "--data-only",
      "-x", "storage.buckets_vectors", "-x", "storage.vector_indexes",
    ]);

    const authCopyPresent = await fileContainsPattern(
      path.join(databaseDirectory, "data.sql"),
      /^\s*COPY\s+(?:ONLY\s+)?auth\.users\s*\(/im,
    );
    if (Number(inventory.authUsers) > 0 && !authCopyPresent) {
      fail("The data dump did not contain an auth.users COPY section even though Auth users exist. No backup was marked complete.");
    }

    const storageResults = [];
    for (const bucket of inventory.buckets || []) {
      const expectedCount = Number(bucket.objectCount);
      const destination = path.join(storageDirectory, bucket.id);
      await mkdir(destination, { recursive: true });

      if (expectedCount > 0) {
        run("supabase", [
          "storage", "cp", BUCKET_PREFIX + bucket.id, destination,
          "--recursive", "--remote=" + PROJECT_REF, "--experimental", "--jobs", "1",
        ]);
      }

      const localFiles = await walkFiles(destination);
      if (localFiles.length !== expectedCount) {
        fail(
          "Storage verification failed for " + bucket.id +
          ": expected " + expectedCount + " objects, copied " + localFiles.length + ".",
        );
      }
      storageResults.push({
        bucket: bucket.id,
        public: bucket.public,
        fileSizeLimit: bucket.fileSizeLimit,
        allowedMimeTypes: bucket.allowedMimeTypes,
        expectedObjects: expectedCount,
        copiedObjects: localFiles.length,
        files: await Promise.all(localFiles.map(async (file) => ({
          path: file.relative.replaceAll("\\", "/"),
          sizeBytes: (await stat(file.absolute)).size,
          sha256: await hashFile(file.absolute),
        }))),
      });
    }

    const manifest = {
      format: "evendia-full-project-backup",
      schemaVersion: 1,
      projectRef: PROJECT_REF,
      createdAt: new Date().toISOString(),
      supabaseCliVersion: cliVersion,
      postgresClientVersion,
      databaseFiles: ["database/roles.sql", "database/schema.sql", "database/history_schema.sql", "database/history_data.sql", "database/data.sql"],
      authUsersInDataDump: authCopyPresent,
      sourceCounts: inventory,
      storage: storageResults,
      excluded: [
        "Vercel environment variables and deployment configuration",
        "Supabase Auth provider settings, API keys, and project secrets",
        "External integrations and DNS configuration",
        "Invitation bearer tokens in raw form (Evendia stores only their hashes)",
      ],
      security: "Contains private guest data and Auth records. GPG-encrypted before the plaintext staging directory is removed.",
    };
    await writeFile(path.join(staging, "backup-manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
    await writeFile(path.join(staging, "README.txt"), [
      "EVENDIA FULL-PROJECT BACKUP",
      "",
      "Contains SQL exports and all objects present in each Storage bucket at capture time.",
      "Confidential: may contain guest contact data and Auth password hashes.",
      "Never commit this archive to GitHub or upload it to a public bucket.",
      "",
      "See docs/BACKUP_AND_RECOVERY.md in the Evendia source repository for restore sequencing and project configuration that must be recreated separately.",
    ].join("\n"), "utf8");

    const stagedFiles = await walkFiles(staging);
    const checksumLines = [];
    for (const file of stagedFiles) {
      checksumLines.push((await hashFile(file.absolute)) + "  " + file.relative.replaceAll("\\", "/"));
    }
    await writeFile(path.join(staging, "SHA256SUMS.txt"), checksumLines.join("\n") + "\n", "utf8");

    run("tar", ["-czf", archivePath, "-C", staging, "."]);
    run("gpg", ["--symmetric", "--cipher-algo", "AES256", "--output", encryptedPath, archivePath]);

    // Decrypt once and inspect the archive before removing plaintext.
    run("gpg", ["--output", verifyPath, "--decrypt", encryptedPath]);
    run("tar", ["-tzf", verifyPath], { stdio: "ignore" });

    const archiveHash = await hashFile(encryptedPath);
    await writeFile(encryptedPath + ".sha256", archiveHash + "  " + path.basename(encryptedPath) + "\n", "utf8");
    encryptionComplete = true;

    console.log("");
    console.log("Encrypted backup created successfully: " + encryptedPath);
    console.log("SHA-256: " + archiveHash);
    console.log("Copy both the .gpg file and its .sha256 sidecar to a separate, private off-site storage location.");
    console.log("Do not store the archive only in this Supabase project or in the public GitHub repository.");
  } finally {
    await rm(staging, { recursive: true, force: true });
    await rm(archivePath, { force: true });
    await rm(verifyPath, { force: true });
    if (!encryptionComplete) await rm(encryptedPath, { force: true });
  }
}

main().catch((error) => {
  console.error("Backup failed: " + error.message);
  process.exitCode = 1;
});
