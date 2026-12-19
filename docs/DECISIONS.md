# Evendia — Current Architecture Decisions

This file describes the deployed system. Earlier browser-only prototypes are retained in Git history, not as current product behavior.

## ADR-001 — Separate application and data ownership
**Status:** Accepted

Evendia has its own GitHub repository, Vercel project, production hostname, and Supabase project. Do not reuse SAGA Portal, ROAM PH, CLEAR, PerQuest, or GatherPlay application databases.

## ADR-002 — Supabase is the Evendia backend
**Status:** Accepted

Supabase PostgreSQL stores workspace, event, website, guest, household, invitation, RSVP, audit, and seating records. Supabase Auth authenticates organizers. Supabase Storage holds binary assets. The production project is `evendia-prod` in Singapore (`ap-southeast-1`).

## ADR-003 — Tenant and event authorization
**Status:** Accepted

- Organizer identity is verified server-side with `auth.getClaims()`.
- Every public application table has RLS enabled.
- Event reads and writes are scoped to workspace membership and allowed roles.
- Owner/admin/planner/editor roles can manage guests, invitations, RSVPs, and seating. Viewers do not receive private guest contact access.
- Public invitation and website functions return narrow allowlisted data. Private helpers use fixed search paths; direct public/anonymous access to private business tables is denied.

## ADR-004 — Guest and invitation privacy
**Status:** Accepted

- Guest and household contact details are private event-scoped records.
- Invitation links use 256-bit random bearer tokens; only SHA-256 hashes are stored.
- Public invitation resolution returns only the invited guest's permitted display data and approved event details.
- RSVP writes are validated, idempotent, rate-limited, and synchronized with seating.
- Guest/household audit and RSVP audit store changed values/field names needed for traceability without copying email, phone, or private notes.
- Invitation links are manually shared. No email/SMTP feature is enabled.

## ADR-005 — Event media visibility
**Status:** Accepted

Uploaded event media is private by default. A selected cover image is copied to the public media bucket only after explicit host consent. Public published snapshots contain only approved public fields and the public media path. Event data JSON export does not include image bytes.

## ADR-006 — Seating plan integrity and recoverability
**Status:** Accepted

Seating is event-scoped and validates capacity, numbered seat overlap, plus-ones, household grouping, and RSVP changes in database triggers/functions. Named versions capture room/table configuration and assignments, exclude guest names/contact details, compare against the current plan, and restore transactionally with a safety copy.

## ADR-007 — GatherPlay remains a separate product
**Status:** Accepted

Evendia owns events, guests, invitations, consent, and RSVPs. GatherPlay owns game sessions, player state, realtime events, and game outcomes. Integration requires server-backed GatherPlay rooms and a one-use, event-scoped guest handoff. No shared database, service-role key in the browser, organizer-cookie sharing, or unnecessary guest PII transfer.

## ADR-008 — Email and public registration gate
**Status:** Accepted

Public registration remains disabled until verified email delivery and Supabase Auth redirect configuration have been tested. Manual invitation-link copying is supported; automated email is not. This gate is intentionally excluded from the current development scope.

## Known operational gaps

- Event JSON export is not a complete backup: it does not contain uploaded media bytes or a full database recovery plan.
- Retention/deletion requests and full backup/restore procedures need to be defined and tested.
- Workspace collaboration and member invitation are not yet available.
- Rich RSVP fields, multi-function invitations, venue objects/constraints, undo/redo, and print-ready coordinator/caterer exports remain on the roadmap.
- A signed-in organizer end-to-end production test is still required because production has no organizer account.
