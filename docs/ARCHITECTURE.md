# Evendia — Technical Architecture Baseline

## 1. Deployment topology
- **Web application:** Next.js App Router on Vercel.
- **Source control:** GitHub repository `engrken/evendia`, production branch `main`.
- **Production hostname:** `evendia.vercel.app`.
- **Runtime:** Node 24.x, Next.js 16.5.3, React 19.3.1, TypeScript.
- **Backend:** dedicated Supabase project `evendia-prod`, reference `ydkspmhsxxmndbtsiohb`, Singapore (`ap-southeast-1`).
- **Authentication:** Supabase Auth through `@supabase/ssr`, browser/server clients, and a root Next.js proxy that refreshes cookies using `auth.getClaims()`.

## 2. Product boundaries
1. Public marketing and intentionally published event pages.
2. Organizer workspace: events, guest management, invitations, RSVP, planning, and seating.
3. Guest experience: invitation link, event details, RSVP, schedule, and check-in.
4. Event engagement: optional GatherPlay event-day game sessions.
5. Platform administration: support, plans, abuse review, and diagnostics.

Use a modular monolith initially. Keep domain logic separated without premature microservices.

## 3. Database foundation
The dedicated Supabase database contains:
- `profiles`: private organizer profile row keyed to `auth.users`.
- `workspaces`: planner tenant.
- `workspace_members`: membership and role.
- `events`: workspace-owned event records.

RLS is enabled on every current public application table. New Auth users receive a private profile through an Auth trigger. Display-name metadata is used for presentation only, never authorization.

## 4. Workspace creation and tenant access
- Dashboard routes require a validated Supabase session.
- The application queries membership rows for the current signed-in user, then lists events only within those workspace IDs.
- RLS remains the final read/write access boundary, independent of application filters.
- Public `create_workspace` is a `SECURITY INVOKER` function, granted only to `authenticated` and denied to `anon`.
- A database trigger assigns the authenticated creator as the initial workspace owner in the same transaction.
- The trigger function is stored in the non-exposed `private` schema, uses a fixed empty search path, validates `auth.uid()`, and has no API execute grant.
- Workspace membership editing/invites are not available yet; users cannot add arbitrary members through the client.
- A two-account SQL test confirmed account A cannot read or update account B's event.

## 5. Organizer authentication
- Password sign-in, email-confirmation callback, password-reset request, password update, and sign-out are implemented with Supabase SSR cookies.
- Server-side identity validation uses `auth.getClaims()`; do not trust `getSession()` as an authorization check.
- Public account registration is deliberately disabled until custom SMTP and Auth redirect allowlist settings are configured.
- Reset and confirmation links require the canonical production Auth Site URL and callback URL allowlist.

## 6. Event data
Event records are created and updated by server actions after validating the authenticated identity and submitted fields. The database re-checks membership roles through RLS. Event types are constrained to wedding, birthday, corporate, social, conference, or other; event status is draft, published, completed, or cancelled.

## 7. Guest and RSVP privacy
- An event owns its guest list.
- Invitation recipients are scoped to one guest and event/function.
- A guest response is scoped to a recipient-specific verified response token/session.
- Public event pages expose only deliberately allowlisted fields.
- RSVP changes update canonical records and create audit history.
- No real guest PII is to be stored until tenant isolation, invitation lifecycle, rate limits, retention, and audit checks pass.

## 8. Security baseline
- Secure, HTTP-only, same-site session cookies.
- RLS is enabled on every current public application table.
- Never authorize based on user-editable `user_metadata`.
- No service-role or secret API key is present in browser code or public Vercel variables.
- Keep uploaded assets private by default; use short-lived signed URLs.
- Apply rate limits to login, RSVP, check-in, and public submission endpoints.
- Maintain audit history for role changes, invitation issuance, RSVP overrides, and seating publication.

## 9. Storage and integration decisions
Supabase is the single backend provider for Evendia: Postgres for structured records, Auth for organizers, and Storage for binary assets. Use private buckets by default. The Evendia project is separate from GatherPlay; no GatherPlay database or credentials are reused.

## 10. Guest invitation token model
Production invitations use high-entropy opaque tokens (at least 256 bits of cryptographic randomness), with only token hashes and event/recipient/expiry/revocation metadata stored server-side. Never put guest PII or sequential IDs in URLs. Resolve tokens server-side with allowlisted output, rate limits, non-enumerable errors, and idempotent RSVP writes. Existing sample invitation routes are design fixtures, not secure shareable invitations.

## 11. GatherPlay integration boundary
Evendia owns workspaces, events, guests, invitations, RSVP, and organizer permissions. GatherPlay owns its game catalogue, rooms, realtime state, player participation, and game results. Integration requires server-backed GatherPlay rooms, realtime cross-device sync, and a stable authenticated launch API. Use a short-lived one-use server-side guest handoff scoped to an event and session.

## 12. Operations
- Keep `main` as production source of truth; avoid unnecessary preview builds.
- Prefer bounded database work and small releases.
- Run type checks and production build before deployment where possible.
- Verify deployment status, route access behavior, and runtime logs after release.
- Record commit and deployment identifiers in the development log.
