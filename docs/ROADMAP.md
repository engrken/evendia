# Evendia — Development Roadmap

**Release strategy:** main-only, production-focused, small verified milestones.

## Milestone 0 — Repository and public foundation
- [x] Create the Evendia GitHub repository.
- [x] Establish the initial Next.js application and brand landing page.
- [x] Connect the repository to Vercel.
- [x] Configure production hostname.
- [x] Confirm production build and public page availability.

## Milestone 1 — Product definition and design system
- [x] Initial product requirements and technical architecture baselines.
- [x] Establish brand tokens, logo mark, and responsive design.
- [ ] Finalize event lifecycle, organizer roles, and guest privacy model.
- [ ] Finalize MVP acceptance criteria and product analytics boundaries.

## Milestone 2 — Organizer experience prototype
- [x] Responsive organizer workspace shell and dashboard overview.
- [x] Event creation form with validation and browser-local event preview list.
- [x] Event-specific organizer workspace with editable local event details and navigation to planning module previews.
- [x] Separate fictional sample guest roster for each event, with add/remove sample actions and RSVP summary in browser-local storage.
- [x] Event-specific invitation preview links for each sample guest, with simulated RSVP responses saved in the same browser.
- [x] Guest-management screen with fictional records, group/status filters, and RSVP summary.
- [x] Interactive seating prototype with guest drag/drop, table shapes, capacity, add/remove, and assignment validation.
- [x] Browser-local seating persistence with validation and restore across refreshes (fictional demo data only).
- [ ] Replace browser-local event and guest records with authenticated server-side persistence.
- [ ] Add real guest and household CRUD, contact details, import/export, and duplicate management after authorization is active.
- [ ] Scope guest, invitation, seating, and activity modules to the selected event after backend provisioning.
- [ ] Add real organizer accounts, secure sessions, and account recovery.
- [ ] Add tenant and event-scoped authorization tests.

## Milestone 3 — Data foundation and authentication
- [ ] Provision a dedicated Evendia database project; see Architecture Decisions.
- [ ] Implement normalized tenant, membership, event, guest, seating, and audit schema.
- [ ] Implement registration, sign-in, recovery, and session lifecycle.
- [ ] Implement tenant-scoped authorization and automated isolation tests.
- [ ] Define retention, export, deletion, backup, and restore procedures.

## Milestone 4 — Event website builder
- [ ] Event lifecycle backed by the database.
- [ ] Public event page builder, reusable templates, draft/publish workflow, and visibility controls.

## Milestone 5 — Guest management and invitations
- [x] Public guest invitation-view prototype with a fixed demo link and simulated RSVP responses.
- [ ] Production invitation issuance, opaque token hashing, expiry, revocation, and recipient-level access.
- [ ] Persist RSVP submissions server-side with idempotency, validation, rate limits, and audit history.
- [ ] Guest/household CRUD, categories, plus-ones, and multiple event functions.
- [ ] CSV import/export and duplicate handling.
- [ ] Invitation recipient and opaque token model.
- [ ] Guest RSVP, custom questions, dietary/accessibility requirements, and deadlines.
- [ ] Email delivery, reminders, event-scoped QR invitations, and check-in.

## Milestone 6 — Production seating planner
- [ ] Persisted multi-room charts and venue dimensions.
- [ ] Canvas pan, zoom, grid, snapping, and keyboard controls.
- [ ] Table and venue-object editor.
- [ ] Seat-level placement, capacity validation, and household constraints.
- [ ] RSVP synchronization without overwriting planner decisions.
- [ ] Undo/redo, autosave, named versions, compare, and restore.
- [ ] PDF floor plan and CSV/PDF assignment reports.

## Milestone 7 — Event-day engagement and GatherPlay integration
- [x] Define Evendia/GatherPlay product boundaries and guest handoff architecture.
- [ ] Complete GatherPlay server-backed rooms and realtime cross-device multiplayer.
- [ ] Add authenticated organizer controls to create, open, pause, and end event-linked game sessions.
- [ ] Add short-lived, one-use, invitation-scoped guest handoff to GatherPlay.
- [ ] Show Join game on the guest invitation only while a session is open.
- [ ] Record limited session metadata and aggregate event summary without duplicating GatherPlay player state.

## Milestone 8 — Wedding planning suite
- [ ] Checklists and timelines.
- [ ] Budget categories, planned/actual amounts, and payment status.
- [ ] Vendor directory, documents, and run-of-show.
- [ ] Collaboration and notifications.

## Milestone 9 — Monetization and growth
- [ ] Free/paid entitlement model and subscription checkout.
- [ ] Premium templates, custom domains, planner workspaces, and cost/abuse controls.

## Milestone 10 — Event-type expansion
- [ ] Birthdays, anniversaries, graduations, reunions, conferences, and corporate event templates.

## Release guardrails
- Do not create unnecessary previews, extra database environments, or seeds.
- Do not store real guest data before authentication, tenant isolation, and privacy controls pass.
- Do not integrate payments before refunds, fees, reconciliation, and support workflows are designed.
- Do not enable invitations or notifications until consent, delivery, and rate controls are in place.
- Each milestone must list changed paths, acceptance criteria, checks, deployment result, and remaining risks.
