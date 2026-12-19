# Evendia — Technical Architecture Baseline

## 1. Deployment topology
- **Web application:** Next.js App Router on Vercel.
- **Source control:** GitHub repository `engrken/evendia`, production branch `main`.
- **Production hostname:** `evendia.vercel.app`.
- **Runtime:** Node 24.x, Next.js 16.5.3, React 19.3.1, TypeScript.
- **Backend:** Dedicated Supabase project `evendia-prod`, reference `ydkspmhsxxmndbtsiohb`, Singapore (`ap-southeast-1`).
- **Authentication integration:** Supabase Auth via `@supabase/ssr`; browser and server clients use the public publishable key. The Next.js root proxy refreshes cookies with `auth.getClaims()`.

## 2. Product boundaries
1. Public marketing and intentionally published event pages.
2. Organizer workspace: events, guest management, invitations, RSVP, planning, and seating.
3. Guest experience: invitation link, guest-facing event details, RSVP, schedule, and check-in.
4. Event engagement: optional GatherPlay event-day game sessions.
5. Platform administration: support, plans, abuse review, and diagnostics.

Use a modular monolith initially. Domain logic stays separated by modules without premature microservices.

## 3. Database foundation
The isolated Supabase database currently contains:
- `profiles`: private organizer profile row keyed to `auth.users`.
- `workspaces`: tenant/planner workspace.
- `workspace_members`: membership and role.
- `events`: workspace-owned event records.

All four public tables have RLS enabled. Workspace creation uses `private.create_workspace(name, slug)`, a narrowly scoped security-definer function that requires `auth.uid()`, creates the workspace, and assigns the creator as owner atomically. Direct client insertion into memberships is not granted; member invitations/role changes require a later privileged workflow. No guest, invitation, RSVP, payment, or audit records have been added yet.

## 4. Core domain model (planned)
User, Workspace, Membership, Event, Guest, Household, Invitation, InvitationRecipient, RSVP, EventFunction, SeatingChart, VenueObject, SeatingTable, Seat, SeatAssignment, ChecklistItem, BudgetItem, Vendor, Asset, AuditLog, Subscription, Entitlement.

Every tenant-owned record must carry a trustworthy workspace/event ownership relationship. Authorization must be enforced at every server action, route handler, and data access boundary.

## 5. Guest and RSVP privacy
- An event owns its guest list.
- Invitation recipients are scoped to one guest and event/function.
- A guest response is scoped to a recipient-specific verified response token/session.
- Public event pages expose only deliberately allowlisted fields.
- RSVP changes update canonical records and generate audit history.
- No real guest PII is to be stored until authentication, RLS, invitation lifecycle, retention, and tenant-isolation checks pass.

## 6. Security baseline
- Use secure, HTTP-only, same-site session cookies.
- Use `auth.getClaims()` for server-side identity validation; do not trust `getSession()` in server code as an authorization check.
- RLS is enabled on every current public application table.
- Never authorize based on user-editable `user_metadata`.
- No service-role or secret API key is present in browser code or Vercel public variables.
- Keep uploaded assets private by default; use short-lived signed URLs.
- Apply rate limits to login, RSVP, check-in, and public submission endpoints.
- Keep audit history for role changes, invitation issuance, RSVP overrides, and seating publication.

## 7. Storage and integration decisions
Supabase is the single backend provider for Evendia: Postgres for structured records, Auth for organizers, and Storage for binary assets. Use private buckets by default. Do not create a Neon/Supabase hybrid. The current project is a separate resource from GatherPlay's existing Supabase project; no GatherPlay database or credentials are reused.

## 8. Guest invitation token model
Production invitations use high-entropy opaque tokens (at least 256 bits cryptographic randomness), with only token hashes and event/recipient/expiry/revocation metadata stored server-side. Never place guest PII or sequential database IDs in URLs. Public token resolution must be server-side with allowlisted output, rate limits, non-enumerable errors, and idempotent RSVP writes. The currently deployed sample invitation is a design fixture, not a secure invitation.

## 9. GatherPlay integration boundary
Evendia owns workspaces, events, guests, invitations, RSVP, and organizer permissions. GatherPlay owns its game catalogue, rooms, realtime state, player participation, and game results. Integration requires server-backed GatherPlay rooms, realtime cross-device sync, and a stable authenticated launch API. Use a short-lived, one-use server-side guest handoff scoped to an event and session; never expose long-lived API keys or pass organizer cookies or guest contact details.

## 10. Operations
- Keep `main` as production source of truth; avoid unnecessary preview builds.
- Prefer bounded database work and small releases.
- Run type checks and production build before deployment where possible.
- Verify deployment status, public route response, and runtime logs after release.
- Record commit and deployment identifiers in the development log.
