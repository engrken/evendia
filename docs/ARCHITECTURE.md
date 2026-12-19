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
The dedicated Supabase database contains profiles, workspaces, workspace members, events, event websites, event households, event guests, invitation records, canonical RSVP rows, guest/household audit history, RSVP audit history, and event-scoped seating charts, tables, assignments, and named seating versions.

RLS is enabled on all 15 public application tables. New Auth users receive a private profile through an Auth trigger. Display-name metadata is used for presentation only, never authorization. Private event media and the separate host-consented public cover-media bucket are configured in Supabase Storage.

## 4. Workspace creation and tenant access
- Dashboard routes require a validated Supabase session.
- The application queries membership rows for the current signed-in user, then lists events only within those workspace IDs.
- RLS remains the final read/write access boundary, independent of application filters.
- Public `create_workspace` is a `SECURITY INVOKER` function, granted only to `authenticated` and denied to `anon`.
- A database trigger assigns the authenticated creator as the initial workspace owner in the same transaction.
- The trigger function is stored in the non-exposed `private` schema, uses a fixed empty search path, validates `auth.uid()`, and has no API execute grant.
- Workspace membership editing/invites are not available yet; users cannot add arbitrary members through the client. Collaboration remains a roadmap item.
- A two-account SQL test confirmed account A cannot read or update account B's event.

## 5. Organizer authentication
- Password sign-in, email-confirmation callback, password-reset request, password update, and sign-out are implemented with Supabase SSR cookies.
- Server-side identity validation uses `auth.getClaims()`; do not trust `getSession()` as an authorization check.
- Public account registration is deliberately disabled until custom SMTP and Auth redirect allowlist settings are configured.
- Reset and confirmation links require the canonical production Auth Site URL and callback URL allowlist.

## 6. Event data
Event records are created and updated by server actions after validating the authenticated identity and submitted fields. The database re-checks membership roles through RLS. Event types are constrained to wedding, birthday, corporate, social, conference, or other; event status is draft, published, completed, or cancelled.

## 7. Guest, invitation, and RSVP privacy
- Event guests and households are persisted in event/workspace-scoped tables. Guest contact details are visible only to authenticated owner/admin/planner/editor roles.
- Guest and household changes record actor, timestamp, entity, action, and changed field names without copying contact values or notes.
- Invitation recipients are scoped to one guest and event. Opaque 256-bit tokens are stored as SHA-256 hashes only; public pages return an allowlisted payload, rate-limit submissions, and do not reveal database IDs or contact details.
- Public RSVP changes upsert one canonical response per guest, reject unauthorized plus-ones, and synchronize seating. RSVP history records guest, organizer, or system actor type, before/after response, plus-one status, invitation reference, and reason-coded organizer corrections.
- Organizer corrections use a checked database function and are audited. Public links remain manually shared until email delivery is separately enabled.
- Public event pages expose only deliberately allowlisted fields. Guest details remain private by default.

## 8. Security baseline
- Secure, HTTP-only, same-site session cookies.
- RLS is enabled on every current public application table.
- Never authorize based on user-editable `user_metadata`.
- No service-role or secret API key is present in browser code or public Vercel variables.
- Keep uploaded assets private by default; use short-lived signed URLs.
- Apply rate limits to login, RSVP, check-in, and public submission endpoints.
- Guest/household and RSVP changes are audited. Workspace membership/role changes and granular seating-operation history remain open requirements before broader collaboration is enabled.

## 9. Storage and integration decisions
Supabase is the single backend provider for Evendia: Postgres for structured records, Auth for organizers, and Storage for binary assets. The `evendia-event-media` bucket is private. Selected cover images may be copied to `evendia-public-event-media` only after explicit host consent; the public site reads only the allowlisted published path. Event JSON export does not include media bytes, so it is not a complete storage backup. The Evendia project is separate from GatherPlay; no GatherPlay database or credentials are reused.

## 10. Guest invitation token model
The production invitation route `/i/[token]` uses high-entropy opaque tokens (256 bits of cryptographic randomness), with only token hashes and event/recipient/expiry/revocation metadata stored server-side. Never put guest PII or sequential IDs in URLs. Tokens are resolved server-side with allowlisted output, rate limits, non-enumerable errors, and idempotent RSVP writes. Organizers copy links manually. Automatic email is disabled until SMTP is configured; the same-browser preview route remains separate from real invitations.

## 11. GatherPlay integration boundary
Evendia owns workspaces, events, guests, invitations, RSVP, and organizer permissions. GatherPlay owns its game catalogue, rooms, realtime state, player participation, and game results. Integration requires server-backed GatherPlay rooms, realtime cross-device sync, and a stable authenticated launch API. Use a short-lived one-use server-side guest handoff scoped to an event and session.

## 12. Operations
- Keep `main` as production source of truth; avoid unnecessary preview builds.
- Prefer bounded database work and small releases.
- The repository migration filenames must match the versions recorded in the production Supabase migration ledger before running the CLI against production.
- Event JSON export provides data portability, not a complete database-and-object-storage backup. A tested full backup/restore and retention/deletion procedure remains required before onboarding real customers.
- Run type checks and production build before deployment where possible.
- Verify deployment status, route access behavior, Supabase security findings, and runtime logs after release.
- Record commit and deployment identifiers in the development log.
