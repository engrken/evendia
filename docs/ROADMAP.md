# Evendia — Development Roadmap

**Release strategy:** main-only, production-focused, small verified milestones.

## Milestone 0 — Repository and public foundation
- [x] Public interactive system showcase with organizer, client, guest, platform administration, privacy, verification, and support walkthroughs using fictional sample data.
- [x] Disable application login and protect organizer/client/platform workspace routes while the public showcase mode is active.
- [x] Create the Evendia repository and Next.js application.
- [x] Establish the brand landing page, Vercel project, and production hostname.
- [x] Verify production build and public page availability.

## Milestone 1 — Product definition and design system
- [x] Product requirements and architecture baseline.
- [x] Brand tokens, logo mark, and responsive design.
- [x] Finalize event lifecycle, organizer role matrix, and guest privacy model.

## Milestone 2 — Organizer experience
- [x] Responsive organizer shell and dashboard.
- [x] Event creation, list, detail, and event edit screens.
- [x] Fictional local guest/invitation/RSVP/seating demonstrations.
- [x] Cloud-backed event create/list/read/update, scoped to workspace membership.
- [x] Connect event-specific guest/invitation previews to cloud event workspaces while retaining fictional browser-local records.
- [x] Reversible event archive/restore with role-checked server actions and a separate archived-events view.
- [x] Event owner/admin client access manager with invitation creation, link rotation, pending-list/revocation, and active-client access revocation.
- [x] Workspace team roster for owners/admins, manual verified-email invitation links, role assignment (planner/editor/viewer), invitation revocation, member removal, and audited membership changes.
- [x] Multi-workspace switching with membership-validated active workspace selection and isolated event lists.
- [x] Explicit ownership transfer offers with owner-only initiation, existing-member acceptance, seven-day expiry, cancellation/decline, and one-owner-per-workspace enforcement.

## Milestone 3 — Data foundation and authentication
- [x] Provision isolated Supabase project in Singapore.
- [x] Profiles, workspaces, workspace memberships, and events schema with RLS.
- [x] Supabase SSR clients and cookie-refresh proxy.
- [x] Password sign-in, confirmation callback, password recovery, password update, and sign-out code paths.
- [x] Session protection for organizer routes.
- [x] Atomic owner workspace creation.
- [x] Two-account tenant isolation test (read and update denial verified; test data rolled back).
- [x] Separate organizer, client, guest-invitation, and platform-administrator entry points using one Auth foundation.
- [x] Advanced organizer dashboard with live workspace-scoped event, guest, invitation, RSVP, seating, and published-website metrics; event readiness progress; and role-aware quick actions.
- [x] Event-scoped client membership model; read-only access to explicitly assigned, active, non-archived events.
- [x] Client access grant/revoke RPC limited to event workspace owner/admin; direct client membership writes revoked.
- [x] Manual client invitation flow: 256-bit link token, SHA-256 hash at rest, 30-day expiry, one-time acceptance, link rotation/revocation, and event owner/admin invitation lists.
- [x] Client acceptance requires an existing Auth account, a confirmed email matching the invitation, a live pending token, and an active event.
- [x] Client invitation preview reveals event brief fields only; raw invitation email and guest records are not exposed.
- [x] Separate platform-admin grants; no self-assignment or workspace-role inheritance.
- [x] Platform-admin route and database authorization require TOTP authenticator verification (AAL2).
- [ ] Add organizer support for creating client accounts after verified SMTP and registration are enabled.
- [x] Platform-admin tenant directory, business verification queue, private supporting-document review, MFA-gated decisions, and auditable business trust status.\n- [x] Trusted one-time first platform-admin provisioning runbook and guarded SQL bootstrap; AAL2-gated admin roster with grant/revoke controls, last-admin protection, and audit history.
- [x] Build in-app support cases for organizer and assigned-client accounts, with private replies, AAL2 administrator triage, internal notes, abuse/safety categories, and an audit trail.
- [ ] Configure Supabase Auth Site URL and redirect allowlist.
- [ ] Configure verified custom SMTP and test confirmation/reset emails on real mailboxes.
- [ ] Enable public registration only after SMTP and redirects pass.
- [x] Authorized event-data JSON export plus streamed event-level ZIP backup for event details, active/archived people records, invitation metadata, RSVPs and audit history, website settings, seating records, and currently referenced private/public website cover files. Invitation token hashes, raw invitation links, Auth/workspace records, and unreferenced Storage objects are excluded.
- [x] Add a local encrypted full-project backup utility and database + Storage recovery runbook, including dynamic counts for every public base table, bucket counts, object checksums, and GPG encryption.
- [x] Add a restore-only recovery SQL helper for the Auth profile trigger, all three Storage buckets, and all eight custom Storage object policies.
- [ ] Execute the first production backup, configure private off-site storage and a recurring schedule/retention policy, and complete a separate-project restore rehearsal before customer onboarding.
- [x] Add baseline regression tests for pagination, ZIP archive integrity/path safety, backup-script safety, seating history, access-portal authorization, and manual client invitation contracts; run tests and TypeScript checks in GitHub Actions for main pushes and pull requests.
- [ ] Expand to authenticated tenant-isolation, invitation/RSVP, seating sync, client invitation, and real Storage end-to-end tests.
- [x] Gate Vercel builds with the regression suite and TypeScript check before Next.js production compilation.
- [ ] Apply GitHub main-branch protection (force-push/deletion restrictions); decide whether required checks should be PR-enforced or retain direct-to-main with the Vercel build gate.

## Milestone 4 — Event website builder
- [x] Event website builder foundation: three templates, editable public content, draft/publish/unpublish controls, and an allowlisted public snapshot route.
- [x] Private event cover image upload with 5 MB image-only restrictions and workspace-scoped Storage RLS.
- [x] Live organizer preview for template and page content edits.
- [x] Explicit host-consent public cover publishing through a separate public bucket, with unpublish and archive cleanup.
- [x] Connect token-verified private guest invitations to their matching published public event website; keep RSVP submission on the private invitation route and never pass its bearer token to the public page.
- [x] Generate per-event Open Graph and Twitter share previews from the published public snapshot and host-approved public cover; keep search indexing disabled by default for guest privacy.\n- [ ] Custom domains and advanced public-page SEO settings.

## Milestone 5 — Guest management and invitations
- [x] Guest and invitation preview UI with fictional data and a public-facing sample guest view.
- [x] Event-scoped guest and household CRUD, CSV import (200 rows max), duplicate handling, soft archival, and field-only audit history.
- [x] Opaque 256-bit guest invitation tokens stored only as SHA-256 hashes, with 30-day expiry, replacement/revocation, and per-guest bearer-link scope.
- [x] Persist RSVP as one upserted response per guest, with a 10-submission / 15-minute invitation throttle and public RPCs that reveal only the invited guest and event display fields.
- [x] Organizer RSVP reporting with response summaries, status filters, plus-one seat counts, and a privacy-conscious CSV export.
- [x] RSVP change history for guest submissions, organizer reason-coded corrections, plus-one changes, and invitation references.
- [ ] Verified SMTP delivery, reminders, QR invitations, and check-in.

## Milestone 6 — Production seating planner
- [x] Persist event-scoped room charts, table shapes/capacity, guest-to-table assignments, plus-one-aware capacity guards, and a privacy-conscious seating CSV export.
- [x] Interactive room canvas with persisted draggable table placement, room-specific aspect ratio, zoom, pan, grid snapping, keyboard nudging, and numbered seat indicators/assignment.
- [x] Keep seating synchronized with RSVP updates: remove declined guests from tables and release assignments when a newly attending plus-one would overlap or exceed capacity.
- [x] Household group seating: assign all active, non-declined members to one table in a single capacity-checked transaction; preserve same-table assignments and reject split or partial placements.
- [x] Named seating versions with current-plan comparison, transactional restore, automatic pre-restore safety copies, and version deletion (50-version event limit).
- [x] Private coordinator seating print pack and caterer confirmed-cover count sheet; both support browser Print / Save as PDF and omit guest contact details.
- [x] Transaction-grouped room, table, and guest-assignment change history with per-object descriptions, latest-change undo/redo, conflict checks, and redo-branch invalidation after a new edit.
- [ ] Authenticated organizer acceptance for seating history and report workflows.

## Milestone 7 — Event-day engagement and GatherPlay integration
- [x] Define product boundaries and secure guest handoff architecture.
- [ ] GatherPlay server-backed rooms and realtime cross-device multiplayer.
- [ ] Authenticated organizer controls and one-use guest handoff.
- [ ] Show Join game only while a session is open.

## Milestone 8 — Wedding planning suite
- [x] Event-scoped planning checklist with priorities, due dates, assignment to active workspace members, completion states, soft archival, and audit history.
- [x] Event-scoped timeline and run-of-show with event-local time ranges, responsible teammates, checklist links, status tracking, soft archive, audit history, and print layout.
- [ ] Budgets, vendor records, cross-event collaboration views, and notifications.

## Milestone 9 — Monetization and growth
- [ ] Free/paid entitlements, checkout, premium templates, custom domains, and cost controls.

## Milestone 10 — Event-type expansion
- [ ] Birthdays, anniversaries, graduations, reunions, conferences, and corporate templates.

## Milestone 11 — Privacy, terms, and data governance
- [x] Publish an initial Privacy Notice and Terms of Service draft at \`/privacy\` and \`/terms\`.
- [x] Prompt all three authenticated sign-in portals to review the documents and acknowledge the current versions before sign-in.
- [x] Record acknowledgement versions and portal in a restricted, server-written database ledger.
- [x] Add an owner-only workspace-erasure request flow and AAL2 platform-admin review queue with audit history, withdrawal, hold, decline, and case closure.
- [x] Keep erasure non-destructive: request submission, review, withdrawal, decline, and closure do not delete records.
- [ ] Complete the operator's legal identity, service address, support/privacy contact, and designated privacy contact details.
- [x] Prepare a controlled organizer/client onboarding runbook with manual provisioning, portal separation, acceptance tests, and stop conditions; production account UAT remains pending.
- [ ] Approve data-category and backup retention periods; define legal holds, portability/export and erasure verification; obtain Philippine privacy-law review.
- [ ] Complete and publish the final processor/subprocessor and cross-border transfer disclosures before general onboarding.
- [x] Implement invitation-verified guest and authenticated event-client data-rights request intake, workspace-scoped organizer handling, AAL2 platform oversight, withdrawal, rate limits, and immutable-by-client audit history.
- [x] Draft operational privacy procedures covering intake/routing, proportionate identity verification, response handling, incident response, retention decisions, backup reconciliation, and governance reviews; operator/legal approval remains pending.
- [ ] Complete the operator's documented response timelines, identity-verification playbook, and legal review for guest/client rights requests.
- [ ] Execute the first encrypted production backup, configure protected off-site retention, and rehearse a separate-project restoration before accepting real customer data.

## Milestone 12 — In-app support and moderation
- [x] Add an authenticated support inbox for organizers and event clients without enabling email delivery.
- [x] Allow optional workspace/event context and verify the requester's actual membership or active client assignment in the database.
- [x] Add private case conversations with requester-only access, administrator-only internal notes, and immutable-by-client audit history.
- [x] Add an AAL2-protected platform support queue with status/priority triage and abuse/safety categorization.
- [x] Add regression coverage for tenant/client boundaries, private notes, AAL2 authorization, and restricted database grants.
- [x] Add invitation-verified guest safety reports for active private invitations, with invitation-bound rate limiting and AAL2 platform review/audit.
- [x] Implement public visitor reporting with server-side Turnstile validation, service-role-only database writes, event-scoped hourly/daily throttles, and AAL2 platform review/audit.
- [ ] Configure the production Turnstile Site Key and Secret Key and verify real challenges before enabling public visitor reporting.
- [ ] Add authenticated user/account restrictions only after appeal, evidence, review, and recovery procedures are approved.

## Release guardrails
- Do not create unnecessary previews, database environments, or seeds.
- Do not store real guest data before tenant isolation, invitation lifecycle, rate limits, audit, and data-governance controls pass.
- Keep event archival reversible; do not expose hard deletion until retention, export, audit, and recovery workflows are defined.
- Do not integrate payments before refunds, fees, reconciliation, and support workflows are designed.
- Do not enable public registration until verified email delivery is available.
