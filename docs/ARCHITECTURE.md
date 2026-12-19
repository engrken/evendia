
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
3. **Guest experience:** Invitation landing, RSVP, event details, and eventually check-in.
4. **Platform administration:** Account support, plan management, abuse review, and operational diagnostics.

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

## 8. Operational principles

- Keep `main` as the production source of truth.
- Avoid unnecessary preview builds and repeat deployments.
- Prefer small changes and bounded database work.
- Run type checks and production build before deployment where the environment permits.
- Verify deployment status, public route response, and runtime logs after production release.
- Record release commits and deployment IDs in the development log.
