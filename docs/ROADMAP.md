# Evendia — Development Roadmap

**Release strategy:** main-only, production-focused, small verified milestones.

## Milestone 0 — Repository and public foundation
- [x] Create the Evendia GitHub repository.
- [x] Establish the initial Next.js application and brand landing page.
- [x] Connect the repository to Vercel and production hostname.
- [x] Confirm production build and public page availability.

## Milestone 1 — Product definition and design system
- [x] Initial product requirements and technical architecture baselines.
- [x] Establish brand tokens, logo mark, and responsive design.
- [ ] Finalize event lifecycle, organizer roles, and guest privacy model.
- [ ] Finalize MVP acceptance criteria and analytics boundaries.

## Milestone 2 — Organizer experience prototype
- [x] Responsive organizer shell, dashboard, event creation, event workspaces.
- [x] Fictional event guest rosters, invitation previews, and RSVP simulation in browser-local storage.
- [x] Interactive seating prototype and browser-local persistence.
- [ ] Replace browser-local event and guest records with authenticated server-side persistence.
- [ ] Add real guest/household CRUD only after authorization is verified.

## Milestone 3 — Data foundation and authentication
- [x] Provision isolated Supabase project `evendia-prod` in Singapore.
- [x] Create profiles, workspaces, memberships, and events schema with RLS.
- [x] Add SSR browser/server clients and Next.js cookie-refresh proxy.
- [ ] Verify full application typecheck/build and production release.
- [ ] Implement organizer registration, sign-in, recovery, and session lifecycle.
- [ ] Configure Auth redirect allowlist, email templates, and custom SMTP.
- [ ] Implement workspace creation/event CRUD server actions and tenant-isolation tests.
- [ ] Define retention, export, deletion, backup, and restore procedures.

## Milestone 4 — Event website builder
- [ ] Database-backed event lifecycle, page builder, reusable templates, draft/publish, and visibility controls.

## Milestone 5 — Guest management and invitations
- [x] Public guest invitation-view prototype with fixed demo link and simulated RSVP.
- [ ] Guest/household CRUD, categories, plus-ones, import/export, and duplicate handling.
- [ ] Opaque invitation tokens, expiry/revocation, recipient-level access, and audit.
- [ ] Persist RSVP with idempotency, rate limits, and privacy-safe public responses.
- [ ] Email delivery, reminders, QR invitations, and check-in.

## Milestone 6 — Production seating planner
- [ ] Persisted multi-room charts, venue dimensions, canvas controls, assignments, validation, undo/redo, and exports.

## Milestone 7 — Event-day engagement and GatherPlay integration
- [x] Define Evendia/GatherPlay product boundaries and guest handoff architecture.
- [ ] Complete GatherPlay server-backed rooms and realtime cross-device multiplayer.
- [ ] Add authenticated organizer controls and one-use guest handoff.
- [ ] Show Join game only while a session is open.

## Milestone 8 — Wedding planning suite
- [ ] Checklists, timelines, budgets, vendors, run-of-show, collaboration, and notifications.

## Milestone 9 — Monetization and growth
- [ ] Free/paid entitlements, checkout, premium templates, custom domains, and cost/abuse controls.

## Milestone 10 — Event-type expansion
- [ ] Birthdays, anniversaries, graduations, reunions, conferences, and corporate templates.

## Release guardrails
- Do not create unnecessary previews, database environments, or seeds.
- Do not store real guest data before authentication, tenant isolation, and privacy controls pass.
- Do not integrate payments before refunds, fees, reconciliation, and support workflows are designed.
- Do not enable invitations or notifications until consent, delivery, and rate controls are in place.
- Each milestone lists changed paths, acceptance criteria, checks, deployment result, and remaining risks.
