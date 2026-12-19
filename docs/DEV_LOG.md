## 2026-12-19 — Event-specific guest roster and invitation preview

**Outcome:** Added a separate fictional roster and individual invitation preview path under each local event. Guest RSVP actions are simulated and saved only in the same browser.

### Changed paths
- `lib/demo-guests.ts` — event-keyed local sample rosters, per-guest preview tokens, sample-only add/remove actions, invitation lookup, and local RSVP updates.
- `app/dashboard/events/[eventId]/people/page.tsx` — event guest directory and invitation tabs, independent per-event counts, guest sample actions, and per-guest preview links.
- `app/i/preview/[eventId]/[token]/page.tsx` — guest-facing event invitation preview and local RSVP simulation.
- `app/dashboard/guests/page.tsx` and `app/dashboard/invitations/page.tsx` — event selectors for their respective modules.
- `app/dashboard/events/[eventId]/page.tsx` and `app/dashboard/dashboard-shell.tsx` — event-specific navigation and active module links.
- `app/dashboard/dashboard.css` — responsive roster, invitation list, and event selection styling.
- `docs/ROADMAP.md` — separates completed local prototypes from production data requirements.

### Acceptance criteria
- Every event initializes its own independent fictional guest roster in the current browser.
- The organizer can add a predefined fictional sample guest or remove an existing sample guest.
- The guest list and invitation preview tabs display per-event RSVP counts.
- Each sample guest has an individual preview path scoped to the event and local invitation token.
- Accept/decline actions update that guest's sample RSVP in the same browser and appear in the organizer invitation list after refresh.
- Opening a preview on another browser/device shows an unavailable message rather than pretending the invitation was delivered.
- No guest emails, phone numbers, real contact data, external messages, auth credentials, database project, or GatherPlay session is collected or connected.

### Verification
- TypeScript and optimized production build are required for the production deployment.
- Build output must include the event people route and nested guest invitation preview route.
- Runtime error scan and production deployment status are checked after the release.
- No automated cross-device or browser automation suite is currently configured.

### Remaining limitations
- Event sample records and RSVP simulations exist only in the organizer's current browser.
- Preview tokens are demo navigation identifiers, not production invitation credentials.
- Email delivery, shareable links, revocation, expiry, server persistence, privacy/tenant isolation, and audit history remain gated on backend provisioning and authentication.

## 2026-12-19 — Event-specific organizer workspace

**Outcome:** Every browser-local event now opens a dedicated planning hub. Organizers can edit its basic details and reach the existing module previews from a single event context.

### Changed paths
- `lib/demo-events.ts` — validates event-kind values when restoring local records and adds a safe update helper for event name, type, date, and venue.
- `app/dashboard/events/[eventId]/page.tsx` — event workspace, missing-event handling, editable details form, module navigation, and clear preview limitations.
- `app/dashboard/events/page.tsx` — event cards now open their event workspace.
- `app/dashboard/events/new/event-form.tsx` — successful event creation opens the newly created event workspace.
- `app/dashboard/page.tsx` — upcoming event rows link to the corresponding event workspace.
- `app/dashboard/dashboard.css` — responsive event workspace layout and focus/hover treatments.
- `README.md`, `docs/ROADMAP.md`, and `docs/DECISIONS.md` — records scope and browser-local limitations.

### Acceptance criteria
- Creating an event opens its event-specific workspace.
- Existing browser-local event cards and upcoming-event rows link to the matching event ID.
- The workspace shows event kind, name, date, and venue.
- Organizers can edit event name, type, date, and venue with basic validation.
- Missing or unavailable local event IDs display a helpful recovery state.
- Linked guest, invitation, seating, and game destinations are clearly identified as shared previews, not event-specific records.
- No real guest data, RSVP, invitation delivery, authentication, cloud persistence, database project, or new preview environment is introduced.

### Verification
- TypeScript and optimized production build are verified by the Vercel production deployment.
- Production route response and runtime error checks are recorded after deployment.
- The localStorage edit flow is implemented in the browser client; no separate automated browser-session test suite is currently configured.

### Remaining limitations
- Event details exist only in the browser where the event was created and can be lost when browser storage is cleared.
- Shared module previews are not associated with the selected event.
- Multi-user event collaboration, guest data, invitations, RSVPs, and GatherPlay session controls remain blocked on the dedicated backend and integration prerequisites.

# Evendia — Development Log

## 2026-12-19 — Persistent seating demo and sample consistency

**Outcome:** Improved the organizer prototype without introducing a database dependency or enabling real guest-data collection.

### Changed paths
- `lib/seating-demo.ts` — added versioned browser-local seating storage, schema checks, capacity/assignment validation, and safe fallback to the fictional default plan.
- `app/dashboard/seating/page.tsx` — restores and saves the demo layout across refreshes, clarifies browser-only behavior, announces planner status accessibly, and avoids duplicate table labels after removals.
- `app/dashboard/guests/page.tsx` — aligns the sample wedding label with Emma & Liam.
- `docs/ROADMAP.md`, `docs/DECISIONS.md`, and `README.md` — records the completed prototype behavior and its privacy boundary.

### Acceptance criteria
- A valid sample seating arrangement can be modified and restored after a page refresh in the same browser.
- Invalid stored data is rejected and the initial sample arrangement is used instead.
- Guest assignments cannot be duplicated across tables, declined sample guests cannot be seated, and table capacities remain enforced by the restored-state validator.
- The demo remains limited to fictional sample people and browser-local state.

### Verification and release
- TypeScript and production compilation are verified through the Vercel production build for this main-branch commit.
- Production routes are checked after deployment for successful responses.
- The interactive persistence flow is implemented for in-browser use; no separate automated browser-session test suite is currently configured.

### Remaining limitations
- Browser storage is device/browser-specific and can be cleared by the user or browser settings.
- No account sync, cloud backup, multi-user collaboration, or production guest-data storage is available.
- Production seating remains gated on isolated backend provisioning, authenticated organizer identity, tenant/event authorization, and server-side invariants.

## 2026-12-19 — Guest invitation view and GatherPlay integration architecture

**Outcome:** Added the first guest-facing invitation prototype and established the cross-product boundary for a future Evendia × GatherPlay event game experience.

### Changed paths
- app/i/[token]/page.tsx and app/i/[token]/invitation-preview.tsx — public guest invitation route, fixed demo-token allowlist, responsive guest experience, simulated RSVP controls, and optional future game-access panel.
- app/i/[token]/invitation.module.css — invitation design and mobile layout.
- app/dashboard/invitations/page.tsx — organizer invitation preview and guest-view entry point.
- app/dashboard/games/page.tsx — organizer-facing GatherPlay integration concept and future operating flow.
- app/dashboard/dashboard-shell.tsx and app/dashboard/dashboard.css — workspace navigation and styling.
- Product requirements, architecture, decisions, roadmap, and README — invitation-token requirements, GatherPlay boundary, readiness dependencies, and limitations.

### Acceptance criteria
- /i/sample-emma-liam serves a guest-facing invitation fixture; unknown tokens return not found.
- Guest accept/decline interactions are explicitly simulation-only and do not send or persist a real RSVP.
- The organizer can reach the invitation preview and planned game integration from workspace navigation.
- The guest view identifies where an organizer-enabled GatherPlay game could appear but does not expose a nonfunctional join link.
- Evendia and GatherPlay remain separate applications and data stores. No credentials, database links, or guest contact data are exchanged.
- The integration roadmap records GatherPlay cross-device realtime rooms and a secure server-side launch contract as prerequisites.

### Verification
- TypeScript and optimized production build are required for deployment.
- Production smoke checks cover landing page, guest invitation preview, invitations organizer page, and games workspace.
- Runtime logs are checked after deployment.

### Remaining limitations
- Demo invitation uses a fixed public fixture; it is not an issued or secret invitation.
- No email delivery, token lifecycle, live RSVP persistence, account access, or organizer event association is active.
- GatherPlay Human Bingo remains same-browser only; no cross-device launch or real Evendia integration is available.
