## 2026-12-19 — Supabase backend project and tenant foundation

**Outcome:** Provisioned a dedicated Evendia Supabase project in Singapore, separate from GatherPlay, and established the first RLS-protected tenant schema.

### Infrastructure
- Supabase project: evendia-prod (ydkspmhsxxmndbtsiohb), region ap-southeast-1, PostgreSQL 17, Free quote $0/month at creation.
- Vercel production environment variables added: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. The publishable key is encrypted in Vercel; no service-role/secret key was added.
- Existing GatherPlay Supabase project was not modified or reused.

### Database changes
- profiles, workspaces, workspace_members, and events tables created.
- RLS enabled on all four public tables.
- Workspace membership roles constrained to owner/admin/planner/editor/viewer.
- Workspace creation uses a restricted function to atomically create the workspace and creator membership; direct membership writes are not exposed to clients.
- No guest, invitation, RSVP, payment, or real customer data is present.

### Application integration
- Added pinned Supabase SSR and JS SDK dependencies.
- Added browser/server Supabase client utilities and a Next.js root proxy for cookie refresh using auth.getClaims().
- Registration/sign-in pages remain inactive until production Auth settings, callback URLs, SMTP, and full account-flow tests are completed.

### Verification
- Project status returned ACTIVE_HEALTHY.
- SQL verification confirmed RLS enabled on all four public application tables.
- Supabase issue checks completed; only informational index usage/foreign-key index findings were returned, no security findings in the current issue response.
- Full app typecheck/build and production deployment remain pending this commit; do not treat authentication or cloud event CRUD as live until those checks and subsequent implementation are complete.

### Remaining gates
- Commit matching SQL migration files into the repository.
- Run local typecheck/build and production deployment verification.
- Configure Auth site URL, redirect allowlist, email templates, and custom SMTP before opening registration.
- Implement server actions for workspace creation and event CRUD, then test cross-tenant RLS isolation.
- Add private event asset bucket policies and upload constraints before file uploads.
- Build guest/invitation/RSVP schema only after tenant authorization tests.


## 2026-12-19 — Authenticated organizer workspace and tenant isolation

**Outcome:** Added Supabase Auth server actions and account flows, protected organizer routes, and moved event creation/listing/detail editing to cloud-backed records. The production signup gate remains closed until email delivery is verified.

### Application changes
- Added password sign-in, email-confirmation callback, password-reset request, password update, and sign-out.
- Added a session guard for all /dashboard routes using verified auth.getClaims().
- Added user profile display in the organizer shell.
- Added workspace bootstrap and server-side event create/update actions.
- Moved dashboard overview, event list, and event detail to Supabase queries scoped to the signed-in user's workspace memberships.
- Kept guests, invitations, RSVP, seating, and GatherPlay as previews; no real guest contact data is collected.

### Database security refinements
- Added an auth-user trigger that creates a private profile row.
- Public workspace creation remains SECURITY INVOKER; its database trigger atomically creates an owner membership.
- The elevated trigger function is inside the non-exposed private schema, has a fixed empty search path, validates the authenticated creator, and has no API execute grants.
- Public RPC execution is denied to anon and granted to authenticated.
- Consolidated workspace SELECT access into one policy to avoid redundant permissive-policy warnings.
- Cross-workspace access was tested using two synthetic accounts inside a transaction that was rolled back: each account saw only its own event; the first account could neither read nor update the second account's event.

### Production configuration
- Added production-only NEXT_PUBLIC_SITE_URL.
- Added production-only EVENDIA_AUTH_SIGNUP_ENABLED=false. Registration remains closed until custom SMTP and the Supabase Auth Site URL/redirect allowlist are configured.
- No service-role or secret key is present in public Vercel variables.

### Verification and remaining gates
- Database issue checks show no security warnings; remaining findings are informational unused-index recommendations.
- Two-account tenant isolation SQL simulation passed; all synthetic accounts and test rows were rolled back.
- Full Vercel typecheck/build and production runtime checks are required for this source commit.
- Verify Auth redirects and password-reset emails using actual mailboxes after custom SMTP and allowlist configuration.
- Do not enable guest PII, invitation tokens, RSVP persistence, or public registration until the email and security acceptance checks pass.


## 2026-12-19 — Cloud event workspaces connected to event-specific guest previews

**Outcome:** Removed the mismatch between account-backed cloud events and the older browser-local demo event registry. Guests and invitations now open from the same cloud event workspace, while all names, sample RSVP responses, and preview tokens remain fictional and local to the current browser profile.

### Application changes
- Reworked the event people route into a server-guarded page that first loads the selected event through the existing tenant-scoped Supabase query.
- Added a client-side preview bridge that mirrors only event display fields (event ID, name, type, date, and venue) into the local demo registry.
- Connected the organizer's global Guest lists and Invitations pages to the signed-in user's cloud events instead of the retired local-only event list.
- Added direct Guest list and Preview guest view links to each event workspace.
- Added copyable same-browser preview links and clarified that those links cannot be used as live invitations or shared to other devices.
- Updated event list status labels and product documentation to distinguish cloud event data from fictional preview data.

### Privacy and scope
- No guest tables, invitation tables, token storage, real RSVP endpoint, SMTP, email integration, or GatherPlay connection were added.
- No guest names or RSVP simulations are uploaded to Supabase.
- Public account registration remains disabled; real guest records and recipient-scoped invitation links remain gated on their production security and data-governance work.

### Verification
- Pending Vercel production build and deployment check for this source commit.
- No database migration was required.


## 2026-12-19 — Reversible event archive and restore

**Outcome:** Added a safe event lifecycle operation that removes archived records from active event views without deleting the underlying event row.

### Database
- Added nullable `archived_at` and `archived_by` columns to `public.events`.
- No event rows were changed; the production events table was empty at migration time.
- Existing tenant RLS policies continue to govern event access. Server actions additionally limit archive/restore to workspace owners, admins, planners, and editors.

### Application
- Added archive and restore server actions with UUID validation, workspace-membership role checks, and revalidation of affected organizer routes.
- Active event lists and dashboard overview exclude archived records.
- Added an Archived events view with restore actions.
- Archived event workspaces are read-only, and their fictional guest/invitation preview route returns to the archived event workspace.
- Archive confirmation clearly states that the event is retained and can be restored.

### Safety boundaries
- This is soft archival only. No SQL DELETE, hard-delete server action, or automated retention purge was added.
- Existing guest/invitation previews remain fictional and browser-local. Public registration and guest PII remain gated on email and security milestones.

### Verification
- Supabase migration applied successfully.
- Vercel production build and runtime verification are required for this source release.


## 2026-12-19 — Event website builder foundation

- Added a tenant-scoped `event_websites` table with three template keys, draft/published states, unique slugs, and a published JSON snapshot.
- Enabled RLS for workspace members and editor roles; anonymous users receive no table privileges.
- Added a fixed-search-path SECURITY DEFINER RPC that returns only the published snapshot for a matching slug, and suppresses archived events.
- Added organizer website editor, template selection, draft save, publish and unpublish actions, and a public `/e/[slug]` page.
- Public content is plain text rendered by React (no raw HTML); the snapshot allowlist excludes guest data, organizer identity, workspace identifiers, and private event fields.
- Email delivery, RSVP persistence, guest records, uploads, and GatherPlay integration remain out of scope.
- Supabase migration applied as `20261219111934_event_website_builder`.


## 2026-12-19 — Private event website media and live editor preview

- Provisioned private Storage bucket `evendia-event-media`, limited to 5 MiB per image and JPEG/PNG/WebP MIME types.
- Added event-folder policies to select, insert, and delete objects based on workspace membership and event ID. Upload/delete requires owner, admin, planner, or editor; anonymous access is not granted.
- Added `event_websites.cover_image_path`; private paths are excluded from the published JSON snapshot.
- Added organizer cover-image upload, signed preview URLs for the authenticated workspace, replace/remove handling, and image-size/type validation.
- Converted template and text fields to controlled inputs so the preview updates as the organizer edits.
- The uploaded cover image is intentionally preview-only. A separate explicit public-media consent/publish workflow is still required before serving an uploaded image to guests.
- Migration applied as `20261219112419_private_event_website_media`.


## 2026-12-19 — Explicit public event cover publishing

- Added a separate public Storage bucket for selected event cover images; the existing upload bucket remains private.
- Added host-controlled consent in the website editor. Publishing copies the selected private image to the public bucket only when the checkbox is enabled.
- The public website reads only the public copy path from the published snapshot; private source paths stay out of the public payload.
- Cross-bucket copy is performed using the signed-in organizer session. Storage RLS restricts public-bucket inserts and deletes to authorized event editors; anonymous users receive no upload or list policy.
- Unpublishing removes the published public cover image. Archiving an event also unpublishes the website and cleans up its public cover image before the event is archived.
- Re-publishing with the public-image option turned off removes the previously published copy while leaving the private source upload untouched.
- Public media is readable by anyone with its URL after the host enables it; this behavior is disclosed beside the consent checkbox.
- Supabase migration: `20261219113216_evendia_public_event_media`.
- End-to-end signed-in upload/copy/unpublish testing remains a separate production acceptance check; deployment build and Storage policy checks do not substitute for a real organizer session.


## 2026-12-19 — Private event guest and household records

- Added event-scoped `event_households` and `event_guests` tables with composite household/event/workspace integrity checks, duplicate prevention, and soft-archive fields.
- Added `event_guest_audit`, populated by a private fixed-search-path trigger. Audit entries store actor, timestamp, entity, action, and changed field names only; they do not copy guest names, contact values, or notes.
- Enabled RLS on all three tables. Guest contact details are available only to authenticated workspace owners, admins, planners, and editors. No anonymous access or invitation/RSVP endpoint was added.
- Added create, update, and archive flows for guests and households; added restore for archived guest records through the protected action path.
- Added CSV import with a 1 MB file limit, 200-row cap, household creation, and duplicate skipping.
- Replaced the event's browser-local sample guest directory with server-loaded records. Invitation pages remain explicitly disabled pending token hashing, expiry/revocation, recipient-scoped access, rate limiting, and email configuration.
- Applied Supabase migration `20261219114219_evendia_event_guest_households`. Production database currently contains no guest or household records.
- The next release must verify signed-in role behavior and tenant isolation before inviting users to enter real guest contact information.

- Added restore controls for archived guests and households; archived records remain retained and can be restored by authorized event editors.
- Added database write guards that bind created/updated actor IDs to the authenticated user and prevent guest/household row IDs or event/workspace ownership from being reassigned.


## 2026-12-19 — Secure guest invitations and public RSVP

- Added event invitation records with one active link per guest, 256-bit URL-safe random tokens, SHA-256 token hashes only at rest, a 30-day default expiry, replacement, and revocation.
- Public invitation read/RSVP uses narrowly scoped RPCs. The public payload includes only event display details, the invited guest's display name/type and plus-one permission, expiry, and that guest's RSVP. Guest emails, phone numbers, workspace IDs, and the wider guest directory are never returned.
- Public RSVP is an idempotent upsert (one current response per guest), supports attending/declined/undecided plus an allowed plus-one, and is throttled to 10 updates per invitation per 15 minutes.
- Organizer actions generate raw tokens server-side and return them once for manual link copying. Supabase stores only token hashes; organizers cannot select token hashes and cannot directly insert/update invitation rows.
- Elevated implementations live in the private schema with fixed search paths; public API wrappers are SECURITY INVOKER.
- Guest archival and event archival automatically revoke active invitations. Restoring an archived guest or event does not reactivate the old invitation.
- The old same-browser `/i/preview/...` sample route remains separate. The real `/i/[token]` page is backed by server-side token validation and no-referrer/noindex metadata.
- Email sending and signup remain disabled until custom SMTP and Auth redirects are verified. No real invitation was issued during implementation.


## 2026-12-19 — Organizer RSVP reporting

- Added an organizer response summary for active guests: active invitation links, attending seats including permitted plus-ones, declined, undecided, and awaiting responses.
- Added RSVP status filters for all, awaiting, attending, declined, and undecided guests in the invitation register.
- Added CSV export for guest name/type, plus-one permission, RSVP response, plus-one attendance, response timestamp, and invitation status/expiry.
- The export intentionally excludes email addresses, phone numbers, household notes, and private guest notes. CSV cells are quoted and spreadsheet-formula-leading values are neutralized.
- Summary calculations exclude archived guests so retained historical responses do not inflate the active-event totals.
- No database migration, SMTP configuration, or email dependency was introduced.


## 2026-12-19 — Persisted event seating planner v1

- Replaced the global browser-only sample seating screen with an event picker and added an event-scoped production seating workspace.
- Added Supabase tables for multiple room charts, tables, and one table assignment per active guest. Charts and tables are workspace/event scoped with RLS; database write guards verify authenticated editor roles and prevent identity reassignment.
- Added room dimensions, supported table shapes (round, square, rectangle, oval, banquet, U-shaped, head table, sweetheart), capacities, and seat-number-ready assignments.
- Assignment guards reject archived or declined guests, verify the selected room/table belongs to the same event, serialize capacity checks by locking the target table, and include an attending plus-one in capacity calculations.
- Organizer UI now supports room creation, table creation/settings, guest assignment and removal, capacity summaries, RSVP status display, over-capacity warnings after RSVP changes, and seating CSV export. The export excludes guest contact details and private notes.
- The sample data route is no longer presented as a production seating planner; all visible guest choices come from the selected event's private guest directory.
- No SMTP or email delivery dependency was introduced.
- Vercel production build is the compile/type-check gate. A signed-in organizer browser test remains unavailable until the organizer account exists; no test users or guest rows were created.


## 2026-12-19 — Seating database index and privilege refinement

- Added covering indexes for the new seating tables' foreign-key columns to avoid introducing unindexed foreign-key warnings.
- Explicitly revoked direct chart deletion from authenticated clients; chart deletion is intentionally not part of the first seating release.
- Supabase security, performance, and health advisor checks completed. No security findings were returned; remaining index warnings belong to pre-existing domain tables or are informational unused-index notices while the new tables have no rows.
- Verified the three seating tables have RLS enabled and no anonymous select/insert access. Production seating charts, tables, assignments, and Auth users remain at zero rows.


## 2026-12-19 — Authorized event data export

- Added a private event JSON export endpoint, available to workspace owners, admins, planners, and editors for active or archived events.
- Export includes event details, active and archived guest/household records, RSVP responses, safe invitation metadata, guest audit history, website settings/content, room charts, tables, and guest seating assignments.
- Invitation SHA-256 token hashes and raw bearer links are never selected or included. The export does include guest contact details and private notes, so it remains an authenticated, no-store download.
- Export queries are paginated in 1,000-row ranges to avoid silently truncating larger event directories.
- The event workspace now exposes a Download event data action, including for archived events.
- The JSON explicitly states that uploaded media file bytes are not included; this export is data portability, not a complete database/object-storage backup.
- No schema migration or SMTP dependency was introduced.


## 2026-12-19 — Interactive seating canvas and numbered seats

- Added a visual floor canvas for each room, with room aspect-ratio context, zoom controls, pan by dragging the empty floor, 2.5% grid snapping, and reset view.
- Tables now render at their persisted normalized room coordinates. Dragging a table saves its position through an authenticated, event-scoped server action; keyboard arrow keys nudge tables in grid increments.
- The canvas shows numbered seat indicators and occupied/available status. Organizer assignment now supports an explicit available seat number or safe database auto-allocation.
- Assignment trigger will serialize allocations by locking the table row and reject overlapping primary/plus-one seat ranges and capacity overflow.
- No new storage, database environment, or SMTP dependency introduced.


## 2026-12-19 — Numbered seating allocation guard

- Added a production migration that serializes seat allocations by locking the chosen table row before reserving numbered seats.
- When no number is supplied, the database assigns the first consecutive available seat block. Explicit seat numbers are checked for conflicts and for sufficient adjacent space for an attending plus-one.
- Primary and plus-one seat ranges are checked for overlap, not just duplicate starting numbers.
- Added the migration mirror to the repository migration folder; no production records were created or modified.


## 2026-12-19 — Automatic RSVP-to-seating synchronization

- Added a private SECURITY DEFINER trigger function with a fixed empty search path; it is not executable by API roles.
- When a guest changes their RSVP to declined, their seating assignment is removed automatically.
- When an RSVP adds an attending plus-one, the trigger verifies that the adjacent numbered seat remains within table capacity and does not overlap another guest/plus-one seat range. If it conflicts, the guest is unseated and remains in the organizer's eligible pool for manual reassignment.
- The trigger runs after public RSVP upserts, so guest-facing RSVP changes and organizer seating records remain consistent without an email service.
- Rollback-only verification passed for a conflicting plus-one and a declined guest; no test data was retained.


## 2026-12-19 — Atomic household group seating

- Added an authenticated, SECURITY INVOKER database function to seat active members of one event household at a single table.
- Household and guest rows are locked during allocation; declined members are excluded and attending plus-ones continue through the existing numbered-seat/capacity trigger.
- Assignment is all-or-nothing. If the group does not fit, numbered seats cannot be allocated, or existing household members are split across tables, the transaction rejects without partial changes.
- Added a household section to the private seating planner, showing eligible members, existing placement, remaining seat requirements, and table choices. If part of a household is already seated, the UI restricts the group action to that table.
- Anonymous execution is revoked; only authenticated users can call the function, which independently checks event membership and organizer role.
- The migration is deployed to production. No test users, events, guests, households, or seating records are created or retained.


## 2026-12-19 — Named seating versions and transactional restore

- Added event-scoped seating snapshots containing room dimensions, table layout/positions/capacities, and guest-to-table assignments. Guest names and contact fields are not copied into snapshots.
- Added named save, current-vs-saved comparison, transactional restore, automatic pre-restore safety copy, and saved-version deletion controls.
- Restore validates that referenced guests remain active and non-declined; failed restores roll back as one transaction.
- A 50-version per-event limit bounds history growth. Email, SMTP, auth registration, and GatherPlay remain unchanged.


## 2026-12-19 — RSVP audit history and organizer corrections

- Added an event-scoped RSVP audit table recording initial submissions and material response changes, before/after response and plus-one values, invitation references, actor type, and timestamp. It does not duplicate guest contact details.
- Public bearer-link submissions are explicitly marked as guest-originated, including when a guest opens the link in a browser with an organizer session cookie.
- Added a role-checked organizer override function with required reason codes. Each correction is recorded as an organizer action and continues through the seating synchronization trigger.
- Added organizer override controls and an RSVP history view to the invitation register.
- Added RSVP history and saved seating versions to the authenticated event JSON export (schema version 2).
- Supabase RLS and execute grants verified; no test events, guests, invitations, or RSVP rows were created.


## 2026-12-19 — Streamed event-level backup ZIP

**Outcome:** Replaced the event workspace's primary download action with a private, streamed ZIP package while preserving the JSON-only export through the explicit `?format=json` option.

### Application changes
- Added a small dependency-free ZIP streaming writer using ZIP data descriptors and CRC-32 checksums. The response is streamed so event packages are not constrained by Vercel's non-streamed 4.5 MB response limit.
- The ZIP includes `event.json`, a package manifest, handling/limitations notes, and the event's current private website cover image plus its separate public copy only when the public cover reference is present.
- Website media paths in the ZIP data are rewritten to package-relative `media/` filenames, so the archive does not expose internal workspace/object paths.
- Preserved an authorized JSON-only event data export for compatibility.
- Added a privacy notice beside the download action because the archive contains guest names, contact details, invitation metadata, RSVP history, and seating information.

### Exclusions and restore boundary
- The archive omits invitation token hashes and raw invitation links, account credentials, Auth users, workspace memberships, and unreferenced Storage objects.
- This is event-level data portability, not full database recovery. Supabase database backups do not include Storage object bytes; a full-project recovery process must back up both database state and Storage objects.
- No automated event restore/import UI or provider-level database restore was added in this milestone.

### Verification
- ZIP format was locally checked with an archive reader; both JSON and binary fixture entries were readable and passed CRC/integrity verification.
- Production has no real organizer/event/media records, so organizer-authenticated download and media-path acceptance remain pending a real event.
- Production deployment must pass Vercel compilation, TypeScript, and public route checks before this milestone is considered released.
- Email/SMTP, public registration, and GatherPlay were not changed.


## 2026-12-20 — Full-project backup utility and recovery runbook

**Outcome:** Added a local encrypted backup utility and a documented restore sequence for the Free-plan Evendia Supabase project. This establishes the operational procedure; it does not claim that a production backup or restore has already run.

### Current provider and data inventory
- Verified that the owning Supabase organization is on the Free plan. Supabase's automatic daily database backups are only included on paid plans; Free projects are directed to regular CLI database dumps and independent off-site backups.
- Verified both Storage buckets: evendia-event-media (private) and evendia-public-event-media (host-consent public bucket). Both currently contain zero objects.
- Verified current Auth, workspace, event, people, invitation, RSVP, audit, and seating record counts are zero.

### Repository changes
- Added scripts/backup/create-supabase-backup.mjs. It creates role/schema/data exports, exports the Supabase migration ledger separately, downloads all Storage bucket objects, checks copied object counts, computes per-object SHA-256 hashes, and produces a GPG AES-256 encrypted archive.
- The utility requires a caller-supplied encrypted local backup volume outside the repository. It does not write database data, Auth data, or object bytes to GitHub or a public artifact.
- It stops if Auth users exist but the data dump does not include the expected auth.users COPY block. It also stops if a Storage bucket's copied object count differs from the source count.
- Added docs/BACKUP_AND_RECOVERY.md with prerequisites, Windows PowerShell invocation, backup contents, restore sequencing, recovery boundaries, and current completion status.
- Added Git ignore rules for backup archives and local backup directories.

### Operational boundary
- The backup utility has not been run against production. This tool session did not have a local privileged database connection string, the CLI workstation, a GPG passphrase, or an independent off-site destination.
- No backup file has been created, no scheduled off-site backup has been configured, and no restore drill has been performed.
- A separate target Supabase project would need a cost review before creation. No new project or branch was created.
- Email/SMTP, public registration, production Auth settings, and GatherPlay were not changed.


## 2026-12-20 — Baseline automated regression suite and CI

**Outcome:** Added a dependency-light Node test suite and a main/PR GitHub Actions workflow without adding a test-framework dependency or any deployment artifacts.

### Coverage
- Pagination: contiguous ranges, short final page, exact-page boundary, null data, query error propagation, and invalid page size.
- ZIP backup writer: local and central directory signatures, descriptor flags, UTF-8 paths, JSON and binary contents, CRC-32, empty archive, and traversal/absolute path rejection.
- Full-project backup contract: encrypted local-volume requirement, output outside repository, roles/schema/data/migration-history dump commands, Auth dump guard, Storage count/hash verification, and GPG archive verification.

### CI
- Added .github/workflows/ci.yml for main pushes, pull requests targeting main, and manual dispatch.
- Workflow installs the pinned package.json dependencies, runs npm test, then npm run typecheck on Node.js 24.
- No artifact upload, preview deployment, database branch, production seed, or Supabase credential is used by CI.
- Vercel remains responsible for the production build/deployment. GitHub branch protection has not been changed, so the CI status is not yet a required merge gate.

### Remaining test gap
- This suite is a baseline regression layer, not a complete system/authorization test suite. Authenticated tenant isolation, public invitation submission, organizer RSVP correction, real Storage media retrieval, and an end-to-end full backup/restore rehearsal remain separate acceptance gates.


## 2026-12-20 — Private seating reports and print-to-PDF exports

**Outcome:** Added role-checked coordinator and caterer reports to the persisted event seating planner.

### Coordinator report
- Shows the event header, room dimensions and a print-friendly room map using persisted table positions.
- Lists each table's active assigned guests, guest type, current RSVP state, primary seat number, and attending plus-one indicator.
- Includes unassigned non-declined guests so coordinators can identify remaining placement work.
- Excludes email addresses, phone numbers, private notes, invitation tokens, and household notes.

### Caterer count sheet
- Counts confirmed attending guests and attending plus-ones from the current RSVP records.
- Breaks confirmed covers down by room and table, and separately identifies attending covers not yet assigned to a table.
- Excludes awaiting, undecided, and declined responses from confirmed meal-cover totals.
- Explicitly states that it is a headcount sheet, not a dietary/allergy or menu-preference register; those fields are not currently collected.

### Security and delivery
- Both report routes repeat the active-event and workspace-role authorization checks on the server and use the signed-in Supabase client with RLS.
- Report queries are paginated; any query error blocks the report rather than silently printing partial data.
- No database migration, new storage bucket, dependency, Auth user, production seed, SMTP setting, or GatherPlay integration was added.
- Reports are HTML print layouts. Organizers use the browser's Print dialog and choose Save as PDF; no server-side PDF binary is generated.
- Organizer-authenticated browser acceptance remains pending because production has no organizer account or event data.


## 2026-12-20 — Seating change history and transactional undo/redo

**Outcome:** Added database-level history capture and organizer undo/redo for seating room, table, and guest-assignment changes.

### Database
- Added `event_seating_change_batches` and `event_seating_change_log` with workspace/event scope, actor ID, transaction grouping, old/new seating-row snapshots, timestamps, and redo-branch state.
- Enabled RLS on both history tables. Authenticated event editors can read their event history; direct client writes are revoked.
- Added history triggers to the three seating tables. Only authenticated organizer changes are recorded; anonymous guest RSVP submissions do not create organizer-history records.
- Added authenticated-only undo/redo RPCs. Replay runs transactionally, suppresses recursive history capture, checks that the target row still matches the expected state, and aborts rather than overwriting a later edit or violating seating capacity/RSVP guards.
- New edits after an undo mark previous redo entries as unavailable. The event retains its latest 500 history batches.
- Migrations applied: `20261220020859_evendia_seating_change_history_undo_redo`, `20261220020910_evendia_seating_history_branch_state`, and `20261220021616_evendia_seating_history_security_and_indexes`.
- Public undo/redo RPC wrappers run as `SECURITY INVOKER`; the private replay helpers enforce the organizer role again before changing any seating rows. The Supabase security advisor returned no findings after this refinement.
- Added covering indexes for the new history-table foreign keys. The remaining performance advisor findings concern pre-existing domain-table foreign keys and indexes that have not yet been exercised by production data.

### Application
- Added a private change-history panel showing room creation/removal/updates, table creation/removal/moves/capacity changes, and guest seating/assignment updates.
- Added Undo and Redo controls with server-side workspace-role verification and stale-state error feedback.
- Detailed history displays names and labels only; guest IDs and row snapshots remain server-side and are not passed to the client.
- No guest contact information, emails, phones, private notes, or invitation material is stored in seating history.

### Verification boundary
- Supabase project remained ACTIVE_HEALTHY. RLS, trigger count, function grants, and zero history rows were verified directly after migration. Anonymous execution of undo/redo is not granted.
- Production still has zero Auth users and zero seating records, so a real signed-in organizer cannot exercise browser undo/redo yet. This is not marked as completed end-to-end acceptance.
- Regression tests cover history formatting, table movement/capacity changes, deleted-object labels, state transitions, and migration security contracts.
- No new Supabase project/branch, production test account, seed data, Storage bucket, SMTP setting, or GatherPlay integration was added.


## 2026-12-20 — Workspace team access and manual member invitations

**Outcome:** Added the first workspace collaboration layer without enabling public registration or email delivery.

### Database and authorization
- Added workspace invitation records with 256-bit random tokens, SHA-256 hashes at rest, 30-day expiry, one pending invitation per workspace/email, replacement, revocation, and one-time acceptance.
- Acceptance requires an authenticated account, confirmed email matching the invited address, a live token, and an active workspace owner/admin. Membership is inserted atomically with invitation acceptance.
- Invitations can assign only planner, editor, or viewer. Owners/admins cannot be granted through this invitation flow.
- Added manager-only workspace roster, role update, and member removal RPCs. Owner/admin memberships are protected from role changes and removal in this screen.
- Added a workspace member audit trail for invite creation/revocation/acceptance, role changes, and member removal. Direct Data API access to invitation/audit tables is revoked.
- Kept anonymous invitation preview in a separate, narrowly granted schema. Preview exposes workspace name, invited role, and expiry only.

### Application
- Added an owner/admin team page, manual link creation/copy, pending invitation list/revocation, member role updates, and removal.
- Added a private workspace invitation landing page and organizer sign-in continuation.
- Added Team navigation to the organizer shell. No SMTP, email delivery, account creation, public registration, admin portal, or GatherPlay behavior was changed.

### Verification boundary
- Production migration `evendia_workspace_team_access` applied successfully.
- No invitation, Auth user, workspace, or membership test records were created.
- Authenticated browser acceptance and cross-tenant membership tests remain pending because production has no Auth users/workspaces.


## 2026-12-20 — Tenant business verification and platform oversight

**Outcome:** Added the first production tenant directory and business-document review workflow. Registration and SMTP remain disabled.

### Tenant submission
- Added an owner/admin Business verification page for legal business name, public name, entity type, DTI/SEC/CDA/BIR/LGU/other issuing authority, registration number, and registered address.
- Added upload support for up to five PDF/JPG/PNG files, with a 10 MB per-file limit and a dedicated private Storage bucket.
- Workspace owners/admins can save a draft, submit evidence, remove files before/after a correction request, and resubmit after the platform requests more information or declines a previous submission.
- Submissions become read-only while pending review and after verification. Uploading documents does not itself grant a trust badge or numeric rating.

### Platform administration
- Added an MFA/AAL2-protected tenant directory with workspace name, primary contact, member/event counts, and business verification status.
- Added a pending verification queue and a tenant review page with short-lived signed document links.
- Platform reviewers can verify, request corrections, or decline a pending application. Non-approval decisions require a reason.
- Business profile changes, document uploads/removals, submissions, and review decisions are recorded in a workspace-scoped audit table.

### Security
- Business profile, document metadata, and audit tables deny direct public/authenticated Data API access; application actions use narrowly scoped RPCs.
- Storage bucket `evendia-business-verification` is private, with PDF/JPEG/PNG MIME restrictions and a 10 MB limit.
- Storage policies limit uploads to workspace owners/admins while the profile is editable; reads require matching document metadata plus workspace manager access or a platform-admin AAL2 session.
- Admin list, retrieval, and decision functions independently check platform-admin AAL2. Tenant actions independently check workspace owner/admin membership.
- Supabase security, performance, and health advisor checks returned no warnings after the migration.

### Verification boundary
- Database migration `20261220040442_evendia_business_verification_and_admin_tools` applied successfully.
- Production contains no Auth users, workspaces, verification submissions, business documents, or seeded test data. Authenticated browser acceptance and actual document-review UAT remain pending until the trusted organizer and platform-admin accounts are provisioned.
- No public registration, email/SMTP, or GatherPlay integration was changed.


## 2026-12-20 — Multi-workspace switching and controlled ownership transfer

**Outcome:** Added explicit workspace selection and a two-party ownership handover flow without public registration or email.

### Multi-workspace experience
- Added a workspace selector to the organizer sidebar and a dedicated **Create workspace** route.
- The selected workspace is persisted in a server-set, HttpOnly, SameSite=Lax cookie. Server actions validate the selected workspace against the signed-in user's actual membership before changing it.
- Organizer event lists and central event lookups use only the active workspace instead of combining events from all memberships.
- New event creation, team administration, and business verification use the selected workspace rather than silently choosing the first membership.
- Creating a workspace immediately selects it for the current session. Existing workspace invitations remain unchanged.

### Ownership administration
- Enforced at most one current owner membership for each workspace.
- The current owner may propose a transfer only to an existing non-owner workspace member.
- The offer expires after seven days and is accepted or declined by the nominated member while signed in to their own account.
- Acceptance is atomic: the nominated member becomes owner and the previous owner becomes admin. The immutable workspace creator field is retained as provenance.
- The current owner can cancel a pending offer. Transfer request status and actor/target references are retained in a private database record.
- The nominated user receives a dedicated **Ownership offers** page. No email or new Auth account is involved.

### Security and verification boundary
- Workspace selection is navigation context, never an authorization claim. Membership checks and database RLS remain authoritative.
- The ownership-transfer table denies direct Data API access. Public RPC wrappers are authenticated-only and their private security-definer functions independently validate the actor and target.
- Transfer creation and acceptance lock transfer records before workspace records to avoid reverse-order concurrent locking.
- No workspaces, memberships, Auth users, or transfer requests were created for testing. Authenticated browser acceptance remains pending until real accounts exist.
- Public registration, SMTP, and GatherPlay remain unchanged.

## 2026-12-20 — Tenant-boundary hardening and platform-admin onboarding

**Outcome:** Completed the remaining server-action workspace-context audit, reduced anonymous database grants, and added an audited platform-administrator provisioning and roster workflow.

### Tenant boundary audit
- Reviewed event workspace routes and their underlying guest, household, invitation, RSVP, seating, website, client-access, archive, and restore actions.
- Event mutations now validate that the target event belongs to the selected workspace before performing updates. The shared event-editability helper applies the same rule to guest, household, invitation, RSVP override, and seating mutations.
- Team, business-verification, client-access revoke, and workspace ownership actions validate IDs against the active workspace or the active event before mutating records.
- Database RLS and authorization RPCs remain the independent security boundary; the active-workspace cookie is a validated navigation context, not an authorization claim.

### Anonymous API hardening
- Revoked anonymous table and sequence privileges across the public schema.
- Changed PostgreSQL default privileges for the app migration role so new public-schema tables, sequences, and functions no longer inherit anonymous privileges.
- Preserved exactly five deliberate anonymous RPC entry points: guest invitation retrieval, client-invite preview, workspace-invite preview, public RSVP submission, and published event website retrieval.
- Kept private event and business-verification Storage buckets private. Public event media remains a dedicated bucket populated only through host-consented publishing flows.

### Platform administrator onboarding
- Added an audited administrator roster module with exact-email grants to existing confirmed Auth accounts, and reason-required revocation.
- Each management RPC rechecks the current platform-admin grant and AAL2. The database prevents self-revocation and prevents removing the final administrator.
- Added a one-time trusted SQL bootstrap that checks the postgres execution role, exact Auth UUID/email correspondence, confirmed email, an empty admin table, and no previous bootstrap audit.
- Fixed and verified the PostgreSQL email validation regex using valid and invalid address examples.
- The bootstrap has not been executed: production currently has zero Auth users and no trusted administrator account identity supplied.
- Public registration, SMTP, email sends, and GatherPlay remain unchanged.

### Verification boundary
- RLS, anonymous grants, default privileges, and function execution grants were inspected against the production catalog.
- No users, workspace records, tenant events, business documents, or administrator grants were created for testing.
- Authenticated organizer/admin E2E and first-admin login/MFA remain pending until real verified accounts exist.


## 2026-12-20 — Full-project backup and restore audit

**Outcome:** Closed a recovery-runbook gap and updated the backup tooling for the current Supabase CLI syntax. The actual backup, off-site copy, and restore rehearsal remain operational gates.

### Production inspection (read-only)
- Confirmed three Evendia Storage buckets: \`evendia-event-media\` (private), \`evendia-public-event-media\` (public only for host-approved cover copies), and \`evendia-business-verification\` (private). All three currently have zero objects.
- Confirmed eight custom RLS policies on \`storage.objects\` and the \`on_auth_user_created_evendia\` trigger on \`auth.users\`.
- Confirmed all 27 current public application tables and Auth users have zero rows. No synthetic accounts or event data were created.

### Repository changes
- Added \`supabase/operations/restore-managed-supabase-objects.sql\` to recreate the Auth profile trigger, three Storage bucket configurations, and all eight Storage object policies on a fresh recovery project.
- Updated \`docs/BACKUP_AND_RECOVERY.md\` to run the helper after core SQL restore, restore all three Storage object directories, and prohibit replaying the entire business-verification migration over an already-restored schema.
- Updated \`scripts/backup/create-supabase-backup.mjs\` to use the current CLI \`--remote=<connection-url>\` syntax and record row counts for all current Evendia public application tables in the backup manifest.
- Added static regression checks for the CLI syntax, complete public-table inventory, Auth trigger, three bucket IDs, and all eight Storage policies.
- Documented that the current CLI requires a database URL process argument; use only a trusted single-user workstation for the backup operation.

### Verification boundaries
- No production database DDL/DML, Auth user creation, Storage write, archive generation, off-site upload, or restore was performed.
- Source checks are automated in GitHub Actions. They do not replace a real encrypted backup and separate-project restore rehearsal.
- Off-site destination, retention schedule, encryption passphrase, and target recovery project remain deliberately unconfigured until separately approved.


### Restore target privilege inheritance follow-up
- Added the current Supabase CLI restore requirement to revoke default privileges for \`anon\` and \`authenticated\` on public tables, functions and sequences before importing \`schema.sql\`. This prevents a fresh target's default grants from being broader than Evendia's explicit source grants.
- Added a regression test that keeps all three privilege-reset statements before the schema import.


## 2026-12-20 — Private invitation and public event website connection

**Outcome:** Connected a guest's token-verified private invitation to the matching published event website without exposing invitation tokens to the public website.

### Database and privacy
- Extended \`private.get_public_event_invitation_impl\` to return the event website slug only when the matching event website is currently published and has a non-null published snapshot.
- Preserved the existing SHA-256 token-hash lookup, revocation/expiry checks, archived-event and archived-guest checks, fixed empty search path, and Security Definer boundary.
- Kept the public website endpoint unchanged. It still receives only a public slug; it does not receive an RSVP token or guest identity.
- If no website is published, the invitation payload returns a null website slug and no navigation link is shown.

### Guest experience
- Added a validated "View the event website" link to the private guest invitation.
- RSVP submission remains on the private invitation route and continues to use the existing invitation token and rate-limited RPC.
- The link is displayed only for a valid published slug returned by the token-verified invitation lookup.

### Verification boundary
- Applied the additive function replacement to production and verified the deployed function definition, fixed search path, Security Definer setting, and existing anonymous/public RPC execution path.
- Production has no guest invitations or event websites, so this change was not tested against real invitation data. No Auth users, workspaces, events, guests, invitations, RSVP records, or Storage objects were created.
- Added regression coverage for the published-only join, the invitation token hash guard, safe slug rendering, and separation from the public website route.


## 2026-12-20 — Initial legal documents and non-destructive data governance

**Outcome:** Added the first Evendia Privacy Notice and Terms of Service drafts, a mandatory legal acknowledgement on every authenticated sign-in portal, and an owner-initiated workspace-erasure request/review workflow. This does not enable public registration, SMTP, hard deletion, or automated retention purges.

### Legal documents and sign-in
- Added public pages at \`/privacy\` and \`/terms\`, version \`2026-12-20-v1\`, with explicit draft banners.
- The drafts explain current account, workspace, business verification, event website, guest, invitation, RSVP, seating, security, and support information; host/operator responsibilities; current hosting/service providers; user rights; and product limitations.
- Organizer, event-client, and platform-administrator sign-in screens share the same blocking acknowledgement. The user must open/review the documents and check the acknowledgement before the password form is shown.
- The server action independently requires the acknowledgement marker, authenticates the account, and records Terms/Privacy version plus portal through a restricted RPC before completing portal routing. If the record cannot be written, the server signs out and refuses to keep the session active.
- The privacy notice is acknowledged as a notice; the checkbox is not treated as blanket consent to every processing purpose.

### Database and request workflow
- Applied migration \`20261220054744_evendia_legal_and_data_governance\`.
- Added the restricted legal acknowledgement ledger and authenticated-only recorder RPC.
- Added an owner-only workspace-erasure request, owner request history and withdrawal, and an AAL2 platform-admin queue/review function.
- All requests and review decisions have immutable-by-client audit entries. The admin review supports under-review, on-hold, declined, and closed states. Closing a request closes its review case only.
- No hard-delete function, cascade purge, background retention job, or automatic data-erasure path was added. Existing event archive/restore stays reversible.

### Remaining legal and production gates
- These are initial drafts, not final legal advice or a completed compliance assessment.
- Operator legal identity, registered/service address, privacy/DPO contact, full processor details, cross-border transfer safeguards, and a defensible retention schedule still need to be supplied and reviewed.
- Guest/client data-rights request routing still needs a complete documented process.
- Before real customer data is accepted, run and protect the first full encrypted production backup and complete a separate-project restore rehearsal.
- Registration remains disabled and SMTP configuration untouched.

### Verification boundary
- Production migration ledger records version \`20261220054744\`.
- After migration, the new acknowledgement, request, and audit tables had zero rows; RLS was enabled and direct browser-role grants were revoked.
- Supabase security advisor returned informational RLS-enabled/no-policy notices for the restricted-RPC-only tables; no new warning-level findings were returned.
- No Auth users, workspaces, events, guests, invitations, legal acceptance rows, or data-request test rows were created. Authenticated browser UAT remains pending until authorized real accounts exist.


## 2026-12-20 — In-app support inbox and moderation triage

**Outcome:** Added private in-app support cases for organizers and assigned event clients, with AAL2 platform-admin triage, internal notes, and audit history. SMTP and public registration remain disabled.

### Database and access boundaries
- Applied \`20261220060131_evendia_support_and_moderation_cases\` and follow-up \`20261220060443_evendia_support_priority_audit_fix\`.
- Added support case, conversation message, and audit tables. All three have RLS enabled and direct \`anon\`/\`authenticated\` table grants revoked. The app uses narrow public RPC wrappers with \`SECURITY INVOKER\`; private implementation functions independently validate the caller.
- Organizer cases can be associated with an actual workspace or non-archived event only when the requester is a workspace member.
- Client cases can be associated with an event only when the requester has an active client assignment for that event. Client portal access does not grant workspace or guest-list access. Workspace names and IDs are hidden from clients unless they are independently workspace members.
- Requesters can read only their own cases and public conversation messages. Internal administrator notes are filtered out of the requester detail response.
- Platform-admin queue, case detail, internal notes, and status/priority changes require the existing AAL2 platform-admin check. Each case creation, reply, internal note, and moderation change is audited.
- Abuse/safety is a report category; the queue supports human review and triage only. No automatic sanctions, account bans, or public anonymous reporting endpoint were introduced.

### Application
- Added organizer support at \`/dashboard/support\` and case conversation routes.
- Added client support at \`/client/support\`, limited to account-level or assigned-event context.
- Added platform support queue at \`/admin/support\` with case review, private notes, status changes, and normal/high/urgent priority.
- Added entry points to organizer, client, and platform navigation.
- Support is in-app only. No SMTP, email notification, new account, registration, or test data was added.

### Verification boundary
- Production migration ledger records \`20261220060131\` and \`20261220060443\`.
- Support case, message, and audit tables were verified empty immediately after migration; RLS was enabled on all three.
- Supabase security advisor reported only informational \`rls_enabled_no_policy\` notices for the new tables, which intentionally deny direct browser access and are accessible through guarded RPCs.
- No Auth users, workspace, event, support case, or message was created. Authenticated browser acceptance remains pending until approved real accounts are available.


## 2026-12-20 — Invitation-verified guest safety reports

**Outcome:** Added a private guest concern-reporting path that relies on the existing high-entropy invitation capability. The public event website remains read-only and does not accept unrestricted anonymous reports.

### Guest reporting and abuse controls
- Added a collapsible private-report form to a valid guest invitation. Categories cover privacy, harassment/safety, misleading event information, invitation misuse, and other concerns.
- The submission RPC recomputes the SHA-256 hash of the 43-character invitation token and accepts only an unrevoked, unexpired invitation for a non-archived guest and event.
- The database serializes report attempts per invitation and allows at most two reports in a rolling 24-hour window. A simple hidden honeypot supplements this limit; it is not represented as CAPTCHA or proof of humanity.
- Report content is limited to 15–2,000 characters. No attachments, email collection, IP-address storage, or SMTP notification were added.
- Each report stores a private invitation reference for eligibility verification and rate limiting. The platform review payload does not return the invited guest's name, email, phone, or invitation token. Event hosts cannot access the report through tenant routes.

### Platform review
- Added an AAL2-only queue and detail page at `/admin/reports`.
- Platform administrators can set status and priority and must record an internal review note. Every review update captures old/new status and priority in an audit row.
- The review UI explicitly does not offer automatic account suspension, event hiding, or host notification.

### Verification boundary
- Production migration `20261220062438_evendia_verified_guest_safety_reports` applied successfully.
- Both new report tables have RLS enabled and direct `anon`/`authenticated` table access revoked. Submission is exposed only through the narrow invitation-verified RPC; queue, detail, and review RPCs independently require platform-admin AAL2.
- Production report and audit tables remain empty. No Auth users, workspaces, events, guests, invitations, or test reports were created.
- Static regression coverage and GitHub Actions TypeScript/test checks run on the main branch. Real guest submission and authenticated admin review remain untested until trusted production invitations and authorized accounts exist.
- Direct public event-page reporting remains intentionally deferred until a genuine human-verification mechanism is configured.


## 2026-12-20 — Public event website visitor safety reporting

**Outcome:** Implemented the public visitor reporting route behind server-verified Cloudflare Turnstile and a service-role-only database write. The code is fail-closed until the production widget keys are configured.

### Public reporting and anti-abuse
- Added a private visitor-report form to published public event websites. It supports privacy, harassment/safety, misleading information, invitation misuse, and other concern categories.
- The browser receives only the Turnstile Site Key. It obtains a challenge token with action `public_event_report` and the event website slug in Turnstile custom data.
- A Supabase Edge Function at `/functions/v1/submit-public-event-safety-report` validates the token directly with Cloudflare Siteverify. It requires success, the exact `evendia.vercel.app` hostname, the expected action, and matching event-slug custom data.
- The Edge Function rejects unexpected browser origins, non-JSON requests, oversized payloads, malformed content, missing secrets, invalid/expired/replayed Turnstile tokens, and Siteverify/network failures.
- The database write function can be executed only by the Supabase service role and rechecks that the requested slug still resolves to a currently published, non-archived event. Browser roles cannot execute the write function or access report tables.
- Event-scoped database throttles limit submissions to 10/hour and 50/day. The service stores no visitor name, email, phone number, IP address, or Turnstile token.
- No automatic event hiding, host notifications, account suspension, or other sanctions are attached to a report.

### Platform review
- Added a separate AAL2-only public visitor report queue at `/admin/reports/public`, with report detail, status/priority controls, and an immutable-by-client review audit.
- Linked the public visitor queue from the existing guest safety report queue. Invitation-based and public-page reports remain separate in source and database.

### Production configuration gate
- Applied migrations `20261220063653_evendia_public_event_website_safety_reports` and `20261220063731_evendia_service_role_private_report_gateway_access`.
- Deployed Edge Function `submit-public-event-safety-report` (JWT verification disabled only because the function performs Cloudflare token validation and strict origin checks itself).
- Production currently has no `NEXT_PUBLIC_TURNSTILE_SITE_KEY` on Vercel and no `EVENDIA_TURNSTILE_SECRET_KEY` in Edge Function secrets. The UI displays that reporting is being configured; the endpoint responds with a fail-closed unavailable status. It does not accept reports until both real keys are configured.
- Configure the public Site Key as Vercel production environment variable `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, and configure the Secret Key only in Supabase Edge Function Secrets as `EVENDIA_TURNSTILE_SECRET_KEY`. Never place the Secret Key in Vercel client-visible variables or source code.
- See `docs/PUBLIC_REPORTING_SETUP.md` for the manual Cloudflare/Supabase/Vercel setup and verification procedure.

### Verification boundary
- Both report tables have RLS enabled and direct browser-role grants revoked. SQL verification confirmed `service_role` can use the private schema and write RPC, while `anon` and `authenticated` cannot execute the public report write RPC. Report, audit, and throttle tables remain empty.
- GitHub regression tests and TypeScript checks cover the Turnstile, service-role-only database boundary, throttles, privacy exclusions, and administrator authorization contracts. A successful live challenge cannot be tested until real Cloudflare keys are configured.
- No Auth users, workspaces, events, guests, invitations, or test reports were created. SMTP and public registration were not changed.


## 2026-12-20 — Privacy-preserving event website share previews

**Outcome:** Published event websites now produce per-event Open Graph and Twitter card metadata for link previews. Search indexing remains disabled by default.

### Implementation
- Added a canonical public page URL and event-specific title/description derived only from the published public website snapshot.
- Added Open Graph and Twitter metadata, with a large social preview image only when the published snapshot contains a valid host-approved public cover path.
- Reused the same strict public-media path validation for the rendered cover and social metadata. The metadata never points at the private event-media bucket.
- Kept `robots.index=false` and `robots.follow=false`. Public sharing previews do not imply permission for search-engine indexing; that remains a separate privacy decision.
- Invalid slugs, unpublished pages, and lookup failures receive a non-indexable unavailable title.

### Verification
- Added regression assertions for published-slug lookup, canonical URL, social metadata, approved public-cover bucket selection, the default noindex policy, and exact escaped media/whitespace patterns.
- No database migration, Auth user, guest/event record, new service, or test data was added.
- This change is grouped into one main-branch commit. CI and the production deployment must pass before the feature is considered released.


## 2026-12-20 — Guest and client privacy rights request workflow

**Outcome:** Added separate request paths for invitation-verified guests and authenticated event clients, plus workspace-organizer handling and an AAL2 platform oversight queue. This is an intake and review workflow only; it does not automatically export, disclose, modify, or delete data.

### Database and authorization
- Applied migration `20261220100707_evendia_guest_client_data_rights_requests`.
- Guest submissions require a current, unrevoked, unexpired private invitation for a non-archived guest and event. The raw invitation token is SHA-256 hashed for eligibility lookup and is not stored in the request or audit record.
- A private per-invitation counter limits guest request submissions to two per rolling 24-hour window. A duplicate open guest request for the same invitation is rejected.
- Client submissions require an authenticated user with an active client assignment. An optional event must be active and explicitly assigned to that account. One open request per client account is allowed; clients can withdraw open requests.
- Guest request review is limited to owner/admin members of the request's actual workspace. Client requests are visible to the requester and AAL2 platform administrators, not to event hosts.
- Request and audit tables have RLS enabled and direct `anon`/`authenticated` grants revoked. Narrow RPC functions enforce request ownership, workspace scope, current membership, or platform-admin AAL2 as appropriate.
- Audit rows record requester type, actor, action, status transitions, note, and timestamp.

### Application
- Added a privacy request form to the private guest invitation.
- Added an authenticated client privacy page for account-level/event-level requests, request history, and withdrawal.
- Added a workspace owner/admin queue for guest requests and audited response status updates.
- Added an AAL2 platform queue covering both guest and client requests.
- Added navigation links and regression coverage for the privacy request boundaries.

### Boundaries and remaining work
- A status such as fulfilled or completed is an organizer/operator declaration only; it does not execute a data export, correction, or deletion.
- No email delivery, public registration, generated identities, test events, guest records, or client accounts were introduced.
- Response deadlines, identity-verification playbooks, evidence retention, escalation, and final rights-request operating procedures still require legal/operator approval.
- Authenticated guest/client and organizer/platform browser acceptance remains pending until real approved accounts and invitations exist.



## 2026-12-20 — Operational privacy procedures and controlled onboarding preparation

**Outcome:** Added operator-facing privacy and controlled onboarding runbooks while preserving the closed-account model. Public registration and SMTP remain disabled.

### Operational privacy
- Added `docs/PRIVACY_OPERATIONS.md` with data-category inventory, privacy-request intake/routing, proportionate identity/authority checks, action approval, secure response, proposed retention decision register, incident/breach escalation, access hygiene, backup reconciliation, and periodic governance review.
- Internal request targets are explicitly labelled operational targets, not statutory deadlines. Philippine privacy counsel must approve the applicable rights-request timing and legal obligations.
- Documented the NPC breach-reporting escalation references and the need for timely controller/operator coordination.

### Controlled onboarding
- Added `docs/ONBOARDING_READINESS.md` with manual account provisioning, portal separation, invitation-only client acceptance, pilot UAT evidence, stop conditions, and explicit production activation gates.
- Confirmed the first-admin and first-organizer procedures remain manual. No Auth users, workspaces, events, guests, client invitations, or test data were created.
- Legal Notice and Terms remain initial drafts pending operator identity, service address, privacy/DPO contact, retention schedule, processor/cross-border disclosures, and Philippine legal review.

### Email fail-closed hardening
- Added a separate `EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED` gate before the password-reset action calls Supabase email delivery.
- Updated the forgot-password page to explain that recovery email is unavailable while outbound delivery is disabled.
- Public sign-up continues to require `EVENDIA_AUTH_SIGNUP_ENABLED=true`; the production setting remains false.
- Added regression assertions for the independent email-delivery gate. SMTP was not configured and no email was sent.

### Production verification and known drift
- Supabase production is `ACTIVE_HEALTHY`; Auth users, workspaces, workspace memberships, platform admins, legal acknowledgements, support cases, and privacy request/audit records are all zero.
- At the time of this entry, Supabase migration history included `20261220102131_evendia_privacy_request_responses` but its source file was not yet present in the repository. This drift was subsequently reconciled in the 2026-12-20 recovery entry below.
- Production database tables and privacy functions were inspected read-only. Privacy request tables have RLS enabled and direct browser grants revoked; platform review functions independently require AAL2.
- A full production backup, off-site copy, separate-project restore, first platform-admin bootstrap, and authenticated organizer/client UAT remain incomplete.

### Release boundary
- No database migration, Auth setting, SMTP setting, public-registration setting, Turnstile key, or Vercel production environment value was changed by this milestone.
- This milestone prepares operational procedures; it does not declare Evendia ready for broad onboarding.


## 2026-12-20 — Privacy request response handoff and migration-source reconciliation

**Outcome:** Completed the requester-facing response handoff for guest/client privacy requests and restored production migration-source parity without replaying database changes.

### Privacy workflow contract fix
- The production database's `20261220102131_evendia_privacy_request_responses` migration extends organizer/platform review RPCs to require a requester-facing response as a fourth argument. The application had still been calling the former three-argument signatures, so reviewers could receive runtime RPC errors even though build-time TypeScript checks passed.
- Updated organizer and platform server actions to validate and supply the separate requester-facing response.
- Kept internal review notes separate from guest/client-facing responses.
- Added response controls to the workspace guest-request queue and AAL2 platform privacy queue.
- Added display of the organizer/platform response history to the guest's same active invitation and the client's authenticated privacy page.
- Added regression coverage for RPC argument shape and response visibility.
- No database rows, accounts, workspaces, or guest records were created for validation.

### Migration-source reconciliation
- Compared all production migration versions against the checked-in migration filenames.
- Recovered `20261220034548_evendia_workspace_team_access.sql` from deployed production function definitions, table constraints, indexes, RLS/grants, and schema/function privileges.
- Corrected the applied email-validation migration version to `20261220034759_evendia_fix_workspace_invite_email_validation.sql`; removed the file carrying the incorrect `20261220034612` timestamp.
- Recovered `20261220102131_evendia_privacy_request_responses.sql` from the deployed columns, wrapper functions, and exact production function definitions.
- Reconstructed migration files are for fresh setup/recovery lineage only. They were **not** applied/replayed against the already-migrated production database.
- Verification: production lists 61 migrations; the repository contains 61 correspondingly versioned migration files, with no missing or extra migration version.

### Workspace-team regression coverage
- Added regression assertions for workspace team invitation table RLS and direct browser-grant revocation, 256-bit token hashing, 30-day expiry, exact confirmed-email acceptance, least-privilege role assignment, audit events, and minimal anonymous preview fields.

### Verification boundary and remaining gates
- The new source release passed the GitHub regression/TypeScript check and Vercel production deployment (READY) at commit `8d3b21c7e67cdc59c8d7e11b531e08a1d89b2927`.
- A subsequent workspace-team regression test was added after that green release. It must pass in the next CI run before treating the newest source as verified.
- The application's public-registration guard and Vercel production feature flag remain closed. `EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED` remains unset/false by fail-closed code behavior. SMTP has not been configured or used.
- The Supabase provider-level Auth "Allow new users to sign up" setting is not exposed through the connected management tools and was not verified by database introspection. Confirm it is OFF directly in Supabase Auth settings before inviting real pilot users; a server-action guard alone does not close the direct Auth API.
- The first production backup, off-site copy, separate-project restore rehearsal, operator legal/contact details, approved retention schedule, processor/cross-border disclosure review, first platform-admin bootstrap, and real organizer/client browser UAT remain open.
