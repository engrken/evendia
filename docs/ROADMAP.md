
# Evendia — Development Roadmap

**Release strategy:** main-only, production-focused, small verified milestones.

## Milestone 0 — Repository and public foundation

- [x] Create the Evendia GitHub repository.
- [x] Establish the initial Next.js application and brand landing page.
- [x] Connect the repository to Vercel.
- [x] Configure production hostname.
- [x] Confirm production build and public page availability.
- [x] Record initial deployment details.

## Milestone 1 — Product definition and design system

- [x] Initial product requirements baseline.
- [x] Initial technical architecture baseline.
- [x] Establish initial brand tokens, logo mark, and responsive page styles.
- [ ] Finalize event lifecycle, organizer roles, and guest privacy model.
- [ ] Finalize MVP acceptance criteria and product analytics boundaries.

## Milestone 2 — Organizer experience prototype

- [x] Responsive organizer workspace shell.
- [x] Dashboard overview and local event count.
- [x] Event creation form with validation.
- [x] Browser-local event preview list.
- [x] Guest-management and seating-planner roadmap screens.
- [ ] Replace browser-local demo records with authenticated server-side persistence.
- [ ] Add real organizer accounts, secure sessions, and account recovery.
- [ ] Add tenant and event-scoped authorization tests.

## Milestone 3 — Data foundation and authentication

- [ ] Provision a dedicated Evendia Postgres project; see [Architecture Decisions](./DECISIONS.md).
- [ ] Implement normalized tenant, membership, event, and audit schema.
- [ ] Implement account registration, sign-in, recovery, and session lifecycle.
- [ ] Implement tenant-scoped authorization and automated isolation tests.
- [ ] Define retention, export, deletion, backup, and restore procedures.

## Milestone 4 — Event website builder

- [ ] Event creation and lifecycle backed by the database.
- [ ] Public event page builder and templates.
- [ ] Draft/publish workflow and visibility controls.
- [ ] Public event routes and metadata.

## Milestone 5 — Guest management and invitations

- [ ] Guest and household management.
- [ ] CSV import/export and duplicate handling.
- [ ] Invitation recipient and token model.
- [ ] Guest RSVP flows and custom questions.
- [ ] Email delivery, reminders, and event-scoped QR invitations.
- [ ] Check-in workflow.

## Milestone 6 — Interactive seating planner

- [ ] Canvas viewport with pan, zoom, grid, and snap.
- [ ] Table and venue-object editor.
- [ ] Guest pool and drag/drop table assignment.
- [ ] Seat-level placement and capacity validation.
- [ ] Keep-together / keep-apart rules.
- [ ] RSVP synchronization.
- [ ] Undo/redo, autosave, and version history.
- [ ] PDF floor plan and CSV/PDF assignment reports.

## Milestone 7 — Wedding planning suite

- [ ] Checklists and timelines.
- [ ] Budget and expense tracking.
- [ ] Vendor contacts and documents.
- [ ] Event run-of-show.
- [ ] Collaboration notifications.

## Milestone 8 — Monetization and growth

- [ ] Free and paid entitlement model.
- [ ] Subscription checkout and billing portal.
- [ ] Premium templates and custom domains.
- [ ] Planner/business workspaces.
- [ ] Usage, cost, and abuse controls.

## Milestone 9 — Event-type expansion

- [ ] Birthdays and anniversaries.
- [ ] Graduations and reunions.
- [ ] Corporate and community events.
- [ ] Event-specific templates and workflows.

## Release guardrails

- Do not create additional environments or preview builds without a concrete test need.
- Do not store real guest data before authentication, tenant isolation, and privacy controls pass.
- Do not integrate payments before refund, fee, reconciliation, and support workflows are designed.
- Do not enable invitations or notifications until consent, delivery, and rate controls are in place.
- Each milestone must list changed paths, acceptance criteria, checks, deployment result, and remaining risks.
