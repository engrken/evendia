# Evendia — Full-project backup and recovery

**Status date:** 2026-12-20  
**Project:** evendia-prod (ydkspmhsxxmndbtsiohb), Singapore  
**Recovery status:** Procedure and local backup utility implemented. A real production backup has **not** yet been run, no off-site destination is configured, and no full restore rehearsal has been completed.

## 1. Current provider coverage

The Supabase organization that owns Evendia is currently on the **Free** plan. Supabase's automatic daily database backups are available on Pro, Team, and Enterprise plans. For Free projects, Supabase recommends regularly exporting the database with the CLI and maintaining off-site copies. Point-in-Time Recovery is a paid add-on and is not enabled for this project.

Database backups do not include the bytes stored through Supabase Storage. The database contains Storage metadata, but objects must be downloaded and preserved separately. Evendia currently has three buckets:

| Bucket | Visibility | Current inventory (2026-12-20) |
|---|---|---:|
| evendia-event-media | Private | 0 objects / 0 bytes |
| evendia-public-event-media | Public, only for host-approved copies | 0 objects / 0 bytes |
| evendia-business-verification | Private | 0 objects / 0 bytes |

The production database and Auth project currently contain no workspaces, memberships, events, guests, invitations, RSVPs, seating records, Auth users, identities, or sessions. That makes this the right time to establish the backup workflow, but it does not substitute for a restore test with representative data.

Official provider references:
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/guides/storage/management/download-objects
- https://supabase.com/docs/reference/cli/supabase-db-dump
- https://supabase.com/docs/reference/cli/supabase-storage-cp

## 2. Backup package produced by the local utility

Run scripts/backup/create-supabase-backup.mjs from a trusted workstation with:

- Node.js 24.x
- Current Supabase CLI and a completed supabase login
- Docker Desktop (the CLI uses a container for the database dump)
- PostgreSQL 17 client tools (psql)
- tar
- GnuPG / Gpg4win
- A BitLocker-encrypted drive or another encrypted local volume with sufficient free space

The utility creates these logical database exports:

- database/roles.sql
- database/schema.sql
- database/data.sql
- database/history_schema.sql
- database/history_data.sql

It also downloads every object from every configured Supabase Storage bucket to storage/<bucket-id>/, records bucket configuration and source counts, and computes SHA-256 hashes for each downloaded object. It compares the number of local files with the source storage.objects count for each bucket. A mismatch fails the backup.

The utility verifies that data.sql contains the auth.users COPY section when the source contains Auth users. If Auth users exist but that section is absent, it stops instead of claiming the dump is complete. Auth data can contain password hashes and is highly sensitive.

Before completing, it creates a tar archive, encrypts it with GPG using AES-256, decrypts it once to validate the archive structure, and writes a SHA-256 sidecar for the encrypted file. On success, the intended deliverables are:

- evendia-full-<timestamp>.tar.gz.gpg
- evendia-full-<timestamp>.tar.gz.gpg.sha256

Plaintext staging and temporary tar files are removed on normal completion or handled errors. Because an abrupt power loss can interrupt cleanup, the output volume must be encrypted before the backup starts. On a later restart, inspect the backup folder for abandoned .evendia-*, .verify-*, or unencrypted .tar.gz files and securely remove them after checking they are not part of an active run.

The utility must be run on a local encrypted volume. It rejects an output directory inside the Git checkout. Do not commit backups, SQL exports, database URLs, Auth data, passphrases, or object files to the public GitHub repository. Do not upload them into Evendia's own Storage buckets as the only copy. The current Supabase CLI accepts the database URL through `--remote=<connection-url>`; the script passes it as a child-process argument, where local process-inspection tools may be able to see it while the command runs. Use a trusted, single-user workstation only, never a shared machine.

## 3. Run a backup from Windows PowerShell

First, install and verify the utilities. Authenticate the CLI interactively once:

~~~powershell
supabase --version
psql --version
tar --version
gpg --version
supabase login
~~~

Use the Supabase Dashboard's **Connect** panel to obtain the production Session Pooler connection string. Do not paste the connection string or password into ChatGPT, a source file, a GitHub Secret, or a committed environment file.

Choose an encrypted destination drive. Example below uses E:; replace it with the actual encrypted volume you control:

~~~powershell
$env:EVENDIA_BACKUP_ROOT = "E:\PrivateBackups\Evendia"

$secure = Read-Host "Paste the Supabase Session Pooler connection string" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:SUPABASE_DB_URL = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    node .\scripts\backup\create-supabase-backup.mjs
}
finally {
    if ($pointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
    Remove-Item Env:SUPABASE_DB_URL -ErrorAction SilentlyContinue
}
~~~

The script uses the configured Evendia project reference by default and the current Supabase CLI `--remote=<connection-url>` syntax. It will prompt for a GPG passphrase to encrypt the archive. Keep that passphrase in a separate password manager; losing it makes the backup unreadable.

When the script succeeds, check that both the .tar.gz.gpg file and the .sha256 sidecar exist. Copy both to an independently administered, private off-site location (for example, encrypted object storage with versioning and MFA-protected access). Verify the copied archive hash there. The off-site destination is not currently configured by this repository, so this copy is still a required manual operational step.

## 4. Recommended backup operation

Until an automated private destination and scheduler are deliberately selected:

1. Run a full backup at least weekly once real organizer data exists.
2. Run one immediately before a schema migration, project configuration change, or planned maintenance.
3. Keep the backup off-site and separate from the Supabase project, Vercel, and the public GitHub repository.
4. Retain multiple dated generations. Agree a retention period before automatic deletion is introduced.
5. Test GPG decryption, archive integrity, SHA-256 verification, and recovery access periodically.

During a backup, avoid concurrent Storage uploads, deletes, or event writes. The database dump is consistent as a database snapshot, but Storage object copies happen separately. The script checks object counts; it cannot detect every same-count replacement that occurs while files are being copied. For a populated production system, schedule a short write-free maintenance window or otherwise freeze writes and file changes for the capture period.

## 5. Restore to a separate Supabase project first

A restore has not been rehearsed. Do not overwrite the current production project as a first test. A target project may have plan or compute costs; obtain and review the quote before creating one. The target should use PostgreSQL 17 and the same Singapore region unless there is a deliberate migration plan.

1. Copy the encrypted archive and its checksum to a private recovery workstation. Verify the encrypted file hash against the .sha256 sidecar.
2. Decrypt the archive into a separate encrypted recovery volume and extract it. Verify the entries in SHA256SUMS.txt.
3. Create and configure a separate target Supabase project. Secure its database password; manually configure extensions and project settings that are not part of the logical dump.
4. Before restoring the schema, connect to the fresh recovery project as the \`postgres\` role and revoke target-project default privileges for browser roles. Run these statements first:

~~~sql
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
~~~

   This prevents the recovery project's default privileges from granting broader access than the source project intended. The schema dump restores Evendia's explicit grants. Repeat these statements before any later restore into the same target.

   Then restore the SQL files using the current Supabase CLI backup/restore guide. The documented core sequence is:

~~~bash
psql \
  --single-transaction \
  --variable ON_ERROR_STOP=1 \
  --file roles.sql \
  --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql \
  --dbname "$TARGET_DB_URL"
~~~

5. Restore the separate Supabase migration ledger files (history_schema.sql and history_data.sql) using the migration-history preservation instructions in the official guide. Do not blindly run every historical application migration over a schema that was already restored from schema.sql.
6. Recreate Evendia's custom objects on Supabase-managed schemas by running `supabase/operations/restore-managed-supabase-objects.sql` in the recovery project's SQL Editor as the `postgres` role. Run it only after the roles, schema and data exports have been restored, and before opening the target to application traffic.

   The helper recreates the `on_auth_user_created_evendia` trigger on `auth.users`, all three bucket configurations, and all eight Evendia policies on `storage.objects`. The required public tables and helper functions are expected to have already been restored from `schema.sql`. It does not replay application migrations or change application rows. Do **not** rerun the entire business-verification migration (`20261220040442_evendia_business_verification_and_admin_tools.sql`) on top of a restored schema; that migration also creates application tables and functions.

7. Re-upload each of the three saved bucket directories to its matching target bucket, preserving the relative object paths. Example for the private bucket:

~~~bash
supabase storage cp "./storage/evendia-event-media" "ss:///evendia-event-media" --recursive --remote="<TARGET_PROJECT_REF>" --experimental --jobs 1
~~~

   Repeat for evendia-public-event-media and evendia-business-verification. Ensure all three target buckets are configured before uploading. This recreates Storage object metadata as the files are uploaded.
8. Restore configuration that is outside the SQL/Storage dump manually: Auth provider and redirect settings, API keys and secrets, project settings, Vercel environment variables, deployment configuration, DNS, and any external integrations. Do not copy secrets into the repository.
9. Keep the recovered project separate from production while verifying it. Check table and Auth counts, the RLS/security advisors, migration versions, all three bucket object counts, object checksums, private/public media behavior, sign-in, guest/event workflows, invitations, RSVP, seating, and export. Only plan a cutover after the restore passes and downtime/data-loss implications are understood.

Supabase documents that Storage object bytes are not restored from database backups, and that some project configuration must be recreated during a project restore. Treat the provider guide as authoritative if CLI flags or restore sequencing change.

## 6. Recovery boundaries

This procedure backs up the database exports and the bytes in every configured Storage bucket. The restore-only SQL helper reconstructs Evendia's custom Auth trigger and Storage policies attached to Supabase-managed schemas. It does **not** automatically preserve:

- Vercel environment variables, deployment aliases, or project-level settings.
- Supabase Auth provider configuration, API keys, secrets, or redirect allowlists.
- DNS records and external integration credentials.
- Raw invitation bearer links. Evendia intentionally stores token hashes only; an issued invitation URL cannot be reconstructed from its hash.
- Any external service data not stored in the Evendia Supabase project.

A full project restore to a new Supabase project requires a separate cutover plan. A rollback to a database backup can discard newer database writes and will not restore Storage objects that were deleted after the backup.

## 7. Current completion record

| Control | Status |
|---|---|
| Free-plan backup limitation documented | Verified |
| Local encrypted database + Storage backup utility | Implemented; not yet run against production |
| Auth-user dump guard | Implemented in utility |
| Bucket count and per-object checksum validation | Implemented in utility |
| Auth profile trigger and eight Storage policies | Restore-only SQL helper implemented; separate restore test pending |
| Off-site backup destination | Not configured |
| Recurring backup schedule and retention | Not configured |
| Full restore rehearsal | Not performed |
| Organizer acceptance using a real production event | Pending; production currently has no event or Auth records |

Do not mark full-project backup and recovery complete until at least one encrypted backup has been created, copied off-site, and successfully restored to a separate target project with data, Auth, Storage, and access controls verified.


## 8. Recovery audit update — 2026-12-20

A read-only production inspection confirmed three Evendia Storage buckets (all currently empty), eight custom policies on \`storage.objects\`, and the \`on_auth_user_created_evendia\` trigger on \`auth.users\`. All 39 current public application tables and Auth users have zero rows. The earlier recovery procedure omitted the business-verification bucket and did not explicitly reconstruct the Auth trigger or all Storage policies; the new restore-only SQL helper closes that procedure gap.

The backup utility now records row counts for every current Evendia public application table and uses the current Supabase CLI \`--remote=<connection-url>\` syntax. This is a tooling/documentation correction only. No production database DDL/DML was run, no backup archive was created, no off-site destination was configured, and no restore rehearsal was performed.
