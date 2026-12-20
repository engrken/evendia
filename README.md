# Evendia

**Plan. Celebrate. Remember.**

Evendia brings event websites, guest management, private invitations, RSVP collection, and seating plans into one organizer workspace. The initial product experience is wedding-first, with additional event types on the roadmap.

## Production
- Web app: https://evendia.vercel.app
- Repository: https://github.com/engrken/evendia
- Backend: dedicated Supabase project `evendia-prod` in Singapore (`ap-southeast-1`).

## Current implementation
- Organizer password sign-in and protected, workspace-scoped event workspaces.
- Separate organizer, event-client, guest-invitation, and platform-administration entry points on one Supabase Auth foundation.
- Event owners/admins can create, rotate, list, and revoke client invitations from each event's Client access module.
- Client links are 256-bit random, SHA-256 hashed in storage, single-use for acceptance, and expire after 30 days. Acceptance requires sign-in with the exact verified email address invited by the organizer.
- Client accounts receive read-only access only to active events explicitly assigned to that user; the client view does not expose guest contacts or organizer controls.
- Platform administrator grants are separate from workspace roles and require TOTP authenticator verification (AAL2).
- Reversible event archival and restoration.
- Initial Privacy Notice and Terms of Service pages with a mandatory acknowledgement on organizer, client, and platform-admin sign-in; accepted document versions are recorded by portal.
- Owner-initiated workspace-erasure request and AAL2 platform-admin review workflow with an audit history. This is a request/review process only; no hard-delete or automatic purge action exists.
- In-app support cases for organizers and assigned event clients, with private conversations, workspace/event scoping, internal administrator notes, AAL2 triage, priority/status changes, and audit history.
- Private guest safety reports from active invitation links and public event-website visitor reports protected by server-verified Cloudflare Turnstile, event-scoped database limits, and an AAL2-only platform review queue. Public visitor reporting remains closed until production Turnstile keys are configured.
- Event website builder with draft/publish controls, allowlisted public snapshots, private image uploads, and explicit consent before publishing a cover image.
- Private event guest and household records, CSV import, soft archival, and field-only audit history.
- Recipient-scoped guest invitation links using 256-bit opaque tokens, SHA-256 hashes at rest, 30-day expiry, replacement, and revocation.
- Public RSVP collection with validation, rate limiting, seating synchronization, and an organizer RSVP change history with reason-coded overrides. A valid private guest invitation also links to its matching published event website without exposing its RSVP token.
- Event-scoped room/table seating, numbered seats, plus-one capacity validation, household group seating, named plan versions, comparison, transactional restore, and undo/redo.
- Authenticated event backup ZIP with private event data, RSVP history, seating versions, and the current website cover images referenced by the event. The ZIP is streamed and private/no-store; a JSON-only export remains available. It is event-level portability, not a full database or Storage backup.
- Local full-project backup utility and recovery runbook for PostgreSQL dumps plus every Supabase Storage bucket, with object checksums and GPG encryption. A restore-only SQL helper reconstructs the custom Auth profile trigger and all three bucket configurations/eight Storage object policies. The backup has not yet been run against production; off-site storage and a restore rehearsal remain operational requirements.

## Product boundaries and release gates
- Evendia does not send client invitation emails. Organizers copy and share the generated client link through their preferred private channel.
- Client registration and account creation remain disabled until verified SMTP delivery and Supabase Auth redirect settings are completed. Invitees need an existing Auth account with a confirmed email matching the invite.
- Guest invitation links and client account links are separate workflows and do not grant each other's permissions.
- Initial platform administrator provisioning is a privileged database operation; the admin portal does not provide self-assignment or public registration. Admin access requires an explicit platform grant and TOTP AAL2.
- The event ZIP includes the current private website cover and its separately approved public copy when configured. Unreferenced objects, Auth/workspace records, and invitation token material are excluded; full-project recovery remains separate.
- Full-project backup and recovery procedure: see [docs/BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md). Supabase Free does not provide automatic daily database backups; schedule encrypted exports and independent off-site copies.
- GatherPlay is not connected. Cross-device multiplayer and the secure event-scoped guest handoff must be ready first.
- Workspace collaboration, rich RSVP fields, venue objects and constraints, final legal publication details, approved retention schedules, guest/client rights-request handling, and complete backup/restore remain on the roadmap.

## Operational privacy and onboarding
- [docs/PRIVACY_OPERATIONS.md](docs/PRIVACY_OPERATIONS.md) defines privacy request intake/response, retention decision controls, incident escalation, access hygiene, and backup/deletion interaction. It remains an operator/legal approval draft.
- [docs/ONBOARDING_READINESS.md](docs/ONBOARDING_READINESS.md) defines the closed, invitation-only organizer/client onboarding process and its hard launch gates.
- Outbound email is separately fail-closed: password recovery will not call Supabase email delivery unless `EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED=true`. Keep it unset/false while SMTP is disabled.

## Access architecture
See [docs/ACCESS_PORTALS.md](docs/ACCESS_PORTALS.md) for portal boundaries, client invitation lifecycle, authorization rules, and the manual initial platform-admin provisioning procedure.

## Technology
- Next.js App Router 16.5.3 / React 19.3.1 / TypeScript
- Vercel production hosting, main branch deployment
- Supabase PostgreSQL 17, Auth, and Storage
- Node.js 24.x

## Local development
Run `npm install`, then `npm run dev`.
Before release, run `npm test`, `npm run typecheck`, and `npm run build`. GitHub Actions repeats the regression tests and TypeScript check on Node.js 24.

## Release principles
- Keep `main` as the production source of truth.
- Avoid unnecessary preview builds and database branches.
- Never commit database credentials or private environment files.
- Enforce tenant access at database RLS and server action boundaries.
- Keep guest and event information private by default.
- Do not market roadmap functionality as live until built and verified.
