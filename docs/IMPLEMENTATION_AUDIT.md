# Evendia — Implementation and Release-Readiness Audit

**Audit date:** 2026-12-19  
**Scope:** Production repository, Supabase schema/RLS/functions/storage, Vercel configuration and deployment health. Email/SMTP was deliberately excluded.

## Executive assessment

The current application has a meaningful production foundation: tenant-scoped event records, private guest data, secure invitation tokens, public RSVP collection, an event website builder, and an event-scoped seating planner. All 15 public application tables have RLS enabled. The Supabase security checks reported no current security findings. The production project is healthy, and the current database contains no user, event, guest, RSVP, invitation, or seating records.

The product is **not yet ready for broad customer onboarding**. The main remaining readiness blockers are a tested full backup/restore process, verified signed-in organizer acceptance, a retention/deletion workflow, and stronger automated regression checks.

## Verified and addressed in this audit

- Added event-scoped RSVP history for guest submissions and organizer corrections. The history captures before/after response, plus-one status, invitation reference, actor type, timestamp, and a reason code for organizer overrides. It does not copy guest contact details.
- Added an authorized organizer RSVP override action. The database function validates workspace role, active event/guest, invitation association, and plus-one permission. A correction also invokes the existing RSVP-to-seating synchronization.
- Added RSVP history and named seating versions to the private event data export. Added a streamed, versioned event ZIP containing the private records and the currently referenced private/public website cover image files. The ZIP rewrites those Storage paths to package-relative paths; token hashes and raw invitation tokens remain excluded. The JSON-only export remains available for data portability.
- Added stable 1,000-row pagination to event guest, household, invitation, RSVP, and seating data reads so a large event is not silently truncated by the API row cap.
- Reconciled seven migration filenames so local filenames match the versions in the production Supabase migration ledger. This is a repository correction; already-applied database migrations were not replayed.
- Updated the README, architecture, decisions, roadmap, and development log to reflect the currently deployed implementation rather than early browser-only prototypes.

## Security and operations verified

| Area | Audit result |
|---|---|
| Public application tables | RLS enabled on all 15 |
| Supabase security checks | No current security findings |
| RSVP override function | Security invoker; authenticated execute only |
| RSVP audit trigger function | Fixed empty search path; execute revoked from API roles |
| Anonymous RSVP | Continues through the limited bearer-token RPC with rate limiting |
| Guest and seating data | No anonymous table access |
| Event media | Private upload bucket; separate public cover bucket requires host consent; event ZIP includes only currently referenced website cover files |
| Vercel production environment | No service-role key exposed in public environment variables |
| Runtime errors | None found in the most recent 7-day check |
| Production data | No Auth users, workspaces, events, guests, invitations, RSVPs, or seating records |

Supabase still reports informational foreign-key-index and unused-index suggestions elsewhere in the project. These are performance advisories, not security findings. The new RSVP audit table's foreign keys have covering indexes.

## Remaining gaps, ranked

### P1 — Must close before real customer data

1. **Full-project backup and recovery:** added a local encrypted CLI backup utility and restore runbook covering database roles/schema/data, migration history, and all Storage buckets with count/hash verification. This remains an operational gap: the utility has not yet been run against production, no private off-site destination or recurring schedule is configured, and no separate-project restore rehearsal has been completed. The event ZIP remains event-level portability, not a whole-project backup.
2. **Retention and deletion:** define the event/guest data retention period, deletion request process, archival lifecycle, invitation cleanup, and media cleanup. Current archival is reversible; hard deletion and a retention purge are intentionally not exposed.
3. **Signed-in production acceptance:** production currently has no organizer account. Real sign-in, event creation, guest management, public invitation/RSVP, organizer correction, seating, image consent, and export flows still need acceptance with a real organizer session. Public registration remains disabled under the separate email gate.

### P2 — Product completeness and operational confidence

4. **Workspace collaboration:** membership management, invitations, role assignment, and role-change history are not implemented.
5. **Richer RSVP requirements:** meal selection, dietary/accessibility information, custom questions, RSVP deadlines, multiple event functions, and event-specific guest party rules remain incomplete.
6. **Seating planner completeness:** venue objects, keep-separate/accessibility constraints, undo/redo, detailed per-operation history, and print-ready PDFs for coordinators/ushers/caterers remain outstanding.
7. **Automated regression and release controls:** added baseline Node regression tests for pagination, ZIP structure/CRC/traversal rejection, and the full-backup safety contract, plus a GitHub Actions workflow that runs those tests and TypeScript checks on `main` pushes and pull requests. There is still no comprehensive end-to-end suite, no real tenant-isolation/auth integration run, and branch protection does not yet require this status check before merge.
8. **Event website integration:** public RSVP navigation and advanced SEO/custom-domain settings still need completion.

### P3 — Future product expansion

9. GatherPlay still requires server-backed multiplayer rooms, realtime cross-device state, authenticated organizer controls, and a one-use guest handoff. It remains separate and is not represented as an available integrated game feature.
10. Plans, payments, vendor workflows, checklist/budget/run-of-show modules, and additional event types remain roadmap items.

## Release and testing limitations

- The RSVP audit schema, RLS policies, grants, and function signatures were inspected after migration. Supabase security checks returned no security findings.
- The production SQL execution tool blocked a rollback-only test that would have created a temporary synthetic Auth user. No attempt was made to bypass that restriction. A real signed-in organizer test remains outstanding.
- The ZIP streaming writer was verified against the standard ZIP format with a local archive-integrity check. Production has no populated events or media, so the authenticated Supabase download path still needs organizer acceptance using a real event.
- The full-project backup utility and restore runbook are in the repository. They have not been run against production because the current tool session has no database password/CLI workstation or off-site backup destination. No backup artifact is being claimed as created, and no restore test is claimed.
- The new baseline regression suite exercises pagination boundaries/errors, ZIP local/central directory metadata, CRC-32 integrity, UTF-8 paths, empty archives, path traversal rejection, and backup-script safeguards. It does not replace authenticated end-to-end tests.
- Vercel production build and route checks are the release gate for this source change.
- Email/SMTP, public registration settings, and GatherPlay configuration were not changed.

## Recommended next development order

1. Run the encrypted local backup utility, place a verified copy in independent private off-site storage, and rehearse restore to a separate approved Supabase project; then define retention/deletion.
2. Add a small automated regression suite for tenant isolation, invitation access, RSVP auditing, capacity rules, and event export.
3. Finish coordinator/caterer print exports and the remaining seating controls.
4. Implement workspace collaboration and richer RSVP fields.
5. Complete website RSVP/SEO integration, then evaluate GatherPlay only when its multiplayer foundation is ready.
