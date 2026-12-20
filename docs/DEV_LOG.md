undefined

## 2026-12-20 — Backup inventory coverage and deployment gate

**Outcome:** Closed a row-count coverage gap in the full-project backup utility and added a production-build safety gate. The project remains closed to public registration and outbound email.

### Backup inventory correction
- A read-only inventory found 39 public base tables in the production database. The backup utility previously counted only 27 of them explicitly, which meant its manifest did not provide row-count evidence for all current product areas even though the SQL data dump covered the public schema.
- Updated `scripts/backup/create-supabase-backup.mjs` to discover all public base tables from `information_schema.tables` and construct a quoted per-table count inventory dynamically.
- Added regression coverage for dynamic discovery and recorded the current 39-table inventory in the test.
- Executed a read-only SQL verification using the same VALUES/count pattern: 39 tables returned, with a count for every table. All 39 currently have zero rows.
- Production Storage inspection confirmed the three expected buckets, with zero objects in each; the eight Evendia `storage.objects` policies are present. The public event media bucket is intentionally public; event media and business-verification buckets remain private.

### Deployment ordering
- Updated the Vercel project build command to run `npm test && npm run typecheck && npm run build`. This makes a Vercel production build fail before Next.js compilation/deployment if the regression suite or TypeScript check fails.
- The Vercel project domains were re-read after the setting change and remained `evendia.vercel.app`, `evendia-kentbsece-7567.vercel.app`, and `evendia-git-main-kentbsece-7567.vercel.app`.
- The production deployment for commit `404dd65206bf165bd852c07c5f8cbbf960d1cb87` reached READY; GitHub Actions regression tests and TypeScript also passed for that commit. The build-gate setting was applied after that deployment, so its first execution evidence will come from the next production build.

### Repository protection status
- The GitHub repository still reports `main` as unprotected and the repository ruleset list is empty.
- The connected GitHub API returned 403 for the branch-protection endpoint, so this integration could not modify repository settings. Added `.github/MAIN_BRANCH_PROTECTION.md` with the exact owner-operated settings and the trade-off between direct-to-main delivery and PR-enforced required checks.
- Direct-to-main remains the current release model. The Vercel build command now gates production builds, but GitHub does not yet block branch deletion/force pushes or enforce PR-only updates. The repository owner must apply the branch rule manually.

### Remaining operational blockers
- The full encrypted production backup has not been executed; no GPG archive or off-site copy exists.
- The separate-project restore rehearsal has not been performed.
- Supabase Auth provider-level `Allow new users to sign up` remains unverified in the Dashboard.
- Legal/operator identity, approved retention, processor/cross-border disclosures, first administrator bootstrap, and real organizer/client browser UAT remain open.
- No users, workspaces, events, guests, requests, or Storage objects were created. No database migration or data mutation was applied.


## 2026-12-20 — Public showcase mode and application login pause

**Outcome:** Switched Evendia into a public, sample-only system showcase. Visitors can explore the product without an account; live account sign-in and protected workspace routes are paused.

### Public walkthrough
- Added \`/explore\`, with guided sections for organizer overview, event workspace, website studio, guests/invitations/RSVP, seating, client portal, guest invitation, platform administration, business verification, privacy/data rights, and support/safety.
- The explorer uses fictional sample content and component-local state only. It does not call Supabase, fetch production records, or perform real account/event/guest mutations.
- Updated landing page calls to action to lead into the public walkthrough rather than the protected organizer dashboard.

### Login and private portal gate
- Added production flag \`EVENDIA_AUTH_LOGIN_ENABLED=false\`.
- Organizer/client/admin sign-in routes, MFA route, account recovery routes, callback exchange, and private portal layouts are redirected to the public explorer.
- Server-side sign-in, recovery, and password-update actions fail closed while the flag is off.
- Client and workspace member invitation acceptance is paused because acceptance requires a signed-in account.
- Guest RSVP links at \`/i/[token]\` remain invitation-token scoped by design; published public event pages at \`/e/[slug]\` remain limited to host-approved published snapshots.
- Public registration remains separately disabled and SMTP/email remains unconfigured.

### Security and verification boundary
- This is an application-level login pause; it does not delete Supabase users, revoke external provider sessions, or disable Supabase Auth outside the Evendia app. Existing data remains protected by RLS and role checks.
- No Supabase data, users, workspaces, events, guest records, or invitations were created or changed.
- Re-enable checklist is documented in \`docs/PUBLIC_SHOWCASE_MODE.md\`; do not enable login from the Vercel flag alone.


## 2026-12-20 — Advanced organizer dashboard

**Outcome:** Replaced the basic organizer home with a workspace analytics and planning control center, and surfaced a clearly fictional snapshot of the updated dashboard in the no-login public showcase.

### Organizer dashboard
- Added workspace-scoped counts and per-event progress for active guests, valid unrevoked invitations, RSVP response categories, confirmed plus-one seats, seating charts, and published event websites.
- The analytics query selects only identifiers and operational fields. It does not retrieve guest names, email addresses, phone numbers, raw invitation tokens, or token hashes.
- Aggregation is restricted to the active workspace and active events returned by the existing membership-scoped event loader. The dashboard only requests guest analytics for owner, admin, planner, and editor roles; other roles receive the event view without privileged guest metrics.
- Added event-date-aware next-event highlighting, timezone-aware countdown, readiness progress, suggested next action links, RSVP breakdown, and quick navigation.
- No schema migration, production data mutation, registration, or email-delivery setting change was made.

### Public showcase
- Expanded the organizer overview with a static sample analytics and readiness panel.
- All displayed public figures are marked fictional and remain local demonstration content; no production account or database data is used.

### Verification
- Added regression assertions for workspace scoping, role gating, minimal data projections, and static-only showcase metrics.
- Full GitHub Actions and Vercel build checks are expected to validate the pushed commit. Production remains in public showcase mode with login disabled.


## 2026-12-20 — Event planning checklist

**Outcome:** Added the first workflow in the wedding planning suite: an event-scoped task board for owners, planners, editors, and read-only viewers.

### Checklist workflow
- Added task categories, priority levels, due dates, notes, active workspace-member assignments, progress states, completion timestamps, and a retained archive/restore workflow.
- Added a recent activity trail recording task creation, edits, status changes, archiving, and restoration.
- Added read-only task access for workspace viewers; task creation, edits, status changes, and archive operations require owner, admin, planner, or editor membership.
- Task assignment is limited to active members of the same workspace. A former member's assignment remains as historical metadata and is displayed without revealing the former member's identity.
- Added the checklist to each event workspace and linked it to organizer dashboard readiness and suggested next actions.

### Security and data handling
- Checklist rows are scoped to an event and workspace through RLS and server-side membership checks.
- Database triggers reject cross-workspace assignments and immutable identity/ownership changes; audit rows cannot be directly written or deleted through browser roles.
- No task templates or sample tasks are inserted into production. The public walkthrough uses fictional client-side tasks only.
- Login and registration remain disabled; no production user, workspace, event, task, or guest data was created.

### Verification
- Added regression assertions for RLS policies, least-privilege grants, immutable audit logging, role-gated server actions, and the static-only public walkthrough.
- The checklist migration is additive and must be applied before enabling this authenticated checklist workflow.


## 2026-12-20 — Event timeline and run-of-show

**Outcome:** Added a persistent, event-local timeline to coordinate event-day activities, responsible teammates, checklist dependencies, and printable schedules.

### Timeline workflow
- Added dated activities with local start/end times, category, location, notes, responsible teammate, checklist link, key-moment highlight, and planned/confirmed/completed/skipped status.
- Timeline entries are grouped chronologically by event-local date and time. The event's configured timezone is displayed with the schedule.
- Added status transitions, edit, soft archive/restore, search, audit history, and print-friendly run-of-show layout.
- Linked schedule entries back to the event checklist and made scheduled moment totals visible in organizer dashboard readiness.
- The public showcase contains a separate fictional run-of-show whose status toggles update only browser-local demo state.

### Security and data handling
- New schedule tables use workspace/event-scoped RLS and least-privilege Data API grants. Direct delete is not granted.
- Database triggers validate editor role, same-workspace teammate assignment, same-event checklist links, immutable record identity, completion timestamps, and audit writes.
- Removing a workspace member clears their schedule assignments. The current task-assignee RPC was also changed to a public SECURITY INVOKER wrapper delegating to an explicitly guarded private SECURITY DEFINER helper.
- Login, registration, and email delivery remain disabled. No production user, workspace, event, task, or schedule content was created.

### Verification
- Added regression assertions for schema bounds, row policies, assignment and task-link guards, audit retention, role-gated server actions, dashboard integration, and static-only public walkthrough.
- Migration applied before feature deployment; release remains gated on regression tests, TypeScript, and Next.js build.



### Follow-up database privilege hardening — 2026-12-20
- Verified effective table privileges after the timeline migration and found inherited default grants from the Supabase project role defaults, including direct DELETE and audit-write grants that were not intended.
- Added a corrective migration that explicitly revokes all privileges from PUBLIC, anon, and authenticated before reapplying only SELECT/INSERT/UPDATE on task and schedule tables and SELECT on their audit tables. RLS policies continue to control which rows each authenticated role can access.
- No records were changed or deleted.
