
# Evendia — Technical Architecture Baseline

## 1. Initial deployment topology

- **Web application:** Next.js App Router on Vercel.
- **Source control:** GitHub repository `engrken/evendia`.
- **Production branch:** `main`.
- **Production hostname:** `evendia.vercel.app`.
- **Function region:** Singapore (`sin1`) is the intended default for latency to the initial Philippine user base, subject to backend data-region alignment.
- **Application:** TypeScript, React, server-first rendering, client components only where interaction requires them.

The current repository is a frontend and product foundation. A dedicated backend provider has not been provisioned. See [Architecture Decisions](./DECISIONS.md). The organizer workspace currently operates in browser-only preview mode and must not be treated as authenticated production functionality.

## 2. Proposed application boundaries

1. **Public experience:** Marketing site and published event pages.
2. **Organizer workspace:** Events, guest management, invitation campaigns, RSVP overview, planning tasks, and seating charts.
3. **Guest experience:** Public invitation link, private guest-facing event details, RSVP, schedule, and check-in.
4. **Event engagement:** Optional event-day game sessions, initially targeting GatherPlay Human Bingo.
5. **Platform administration:** Account support, plan management, abuse review, and operational diagnostics.

Use a modular monolith initially. Keep domain logic separated by modules without prematurely introducing microservices.

## 3. Core domain model (conceptual)

- User
- Organization / PlannerWorkspace
- Membership (role and status)
- Event
- EventModule / EventSettings
- EventPage / PageSection
- Guest
- Household / GuestGroup
- Invitation / InvitationRecipient
- RSVP / RSVPAnswer
- EventFunction
- SeatingChart
- VenueObject
- SeatingTable
- Seat
- SeatAssignment
- MealOption / DietaryRequirement
- ChecklistItem
- BudgetItem
- Vendor
- Asset
- AuditLog
- Subscription / Entitlement

Every tenant-owned record must carry a trustworthy tenant or event ownership relationship. Authorization must be enforced on the server and not inferred from client-provided identifiers.

## 4. Guest and RSVP ownership

- An event owns its guest list.
- An invitation recipient refers to an event guest and a specific event/function invitation.
- A guest response is scoped to the invitation recipient and verified response token/session.
- Public event pages expose a deliberate allowlist of fields only.
- RSVP changes should update the canonical response record and generate an audit entry.
- Seating views consume the canonical guest and RSVP data; do not maintain a separately editable shadow guest list.

## 5. Seating planner domain rules

- A seating chart belongs to an event and optionally to a room/function.
- A table has a defined shape, capacity, position, rotation, and dimensions.
- Seats have stable identities and optional positions.
- A guest may have at most one active assignment per seating chart.
- Assigned guests must be eligible for the associated event function and have an allowed attendance status according to event policy.
- Table capacity cannot be exceeded.
- Keep-together and keep-apart constraints must be validated.
- Automatic seating is a suggestion; committing it requires organizer confirmation.
- Autosave and version history must protect against lost work and support restoration.
- Validate all invariants server-side even when the canvas prevents invalid actions in the UI.

## 6. Security and privacy baseline

- Use managed authentication only after provider choice and production callback review.
- Use secure, HTTP-only, same-site cookies where applicable.
- Enforce authorization at every server action, route handler, and data access boundary.
- Use opaque, revocable invitation tokens; store token hashes where practical.
- Apply rate limits to login, RSVP, check-in, and public submission endpoints.
- Prevent guest enumeration and avoid putting names, email addresses, phone numbers, or dietary details in QR payloads or public URLs.
- Store uploaded assets privately unless the host explicitly publishes them.
- Keep credentials in Vercel environment variables or a dedicated secrets manager, never in Git.
- Maintain audit history for role changes, invitations, RSVP overrides, and seating publication.

## 7. Storage and integration decisions (not yet selected)

A dedicated Evendia database is pending provisioning. The connected Vercel-managed Neon configuration is installed, but direct Neon API project creation is blocked for that managed organization and the exposed Vercel tool surface does not offer Neon resource provisioning. Do not reuse another product's existing database. After the isolated database is provisioned, choose the ORM/driver, apply a documented schema migration, enable managed authentication, configure trusted origins and production email delivery, and keep DB credentials server-only.

## 8. Guest invitation link model

The production path will use a high-entropy opaque token (at least 256 bits of cryptographic randomness) in a route such as /i/{token}. Store only a token hash and metadata server-side: event, invitation recipient, allowed functions, expiry, revocation, and last-use/audit state. Never place guest PII or sequential database IDs in the URL. Resolve the token server-side and return a deliberately allowlisted guest view. Apply rate limits, safe error messages, response idempotency, and revocation checks. Do not expose invitation existence through distinguishable error messages.

The currently deployed /i/sample-emma-liam route is a fixed public design fixture, not a generated or secure invitation. Its RSVP actions are simulated only and must not be used for live guest responses.

## 9. GatherPlay integration boundary

**Product ownership**
- Evendia is authoritative for workspaces, events, guests, invitations, allowed attendees, RSVP, and organizer permissions.
- GatherPlay is authoritative for game catalogue, game sessions/rooms, player participation state, realtime game events, winner claims, and game results.

**Target flow**
1. An authorized Evendia organizer requests a GatherPlay session for one event.
2. GatherPlay creates a session and returns a non-secret session reference and state.
3. When the session is open, Evendia's invitation page displays Join game only for a valid event invitation.
4. The Evendia server issues or exchanges a short-lived, one-use handoff code scoped to the guest pseudonymous reference, event, session, audience, and join permission.
5. The GatherPlay server validates issuer, audience, signature, expiry, session state, one-time ID/replay protection, and invitation-derived scope before admitting the player.
6. The guest plays in the GatherPlay player experience; the organizer operates the room through the GatherPlay host controls launched from the Evendia workspace.

Use an asymmetric signed assertion or one-time server-side exchange; do not put a long-lived API key in the browser, do not pass organizer cookies, and do not send guest emails/phone numbers. Prefer a random event-scoped pseudonymous participant ID and a guest-approved display name. Keep game marks and player-level game state in GatherPlay; Evendia should store only the external session reference, status, and limited aggregate summary needed for event operations. Joining is optional. Revocation, event closure, and session end must prevent further joins.

**Current dependency:** The inspected GatherPlay Human Bingo implementation in engrken/connect currently stores room/player state in browser localStorage/sessionStorage and explicitly reports that cross-device rooms are not enabled. Its own README identifies realtime backend work as a prerequisite. A live Evendia integration must wait until GatherPlay has server-backed rooms, realtime cross-device sync, and a stable authenticated session/launch API.

## 10. Operational principles

- Keep `main` as the production source of truth.
- Avoid unnecessary preview builds and repeat deployments.
- Prefer small changes and bounded database work.
- Run type checks and production build before deployment where the environment permits.
- Verify deployment status, public route response, and runtime logs after production release.
- Record release commits and deployment IDs in the development log.
