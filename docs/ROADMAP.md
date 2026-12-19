# Evendia — Development Roadmap

**Release strategy:** main-only, production-focused, small verified milestones.

## Milestone 0 — Repository and public foundation

- [x] Create the Evendia GitHub repository.
- [ ] Establish initial Next.js application and brand landing page.
- [ ] Connect the repository to Vercel.
- [ ] Configure production hostname.
- [ ] Confirm production build and public page availability.
- [ ] Record initial deployment details.

## Milestone 1 — Product definition and design system

- [x] Initial product requirements baseline.
- [x] Initial technical architecture baseline.
- [ ] Finalize brand tokens, logo assets, and page design standards.
- [ ] Finalize event lifecycle, organizer roles, and guest privacy model.
- [ ] Finalize MVP acceptance criteria and product analytics boundaries.

## Milestone 2 — Data foundation and authentication

- [ ] Select PostgreSQL provider and region.
- [ ] Create normalized tenant, membership, event, and audit schema.
- [ ] Implement account registration, sign-in, recovery, and session lifecycle.
- [ ] Implement tenant-scoped authorization and automated isolation tests.
- [ ] Define retention, export, deletion, backup, and restore procedures.

## Milestone 3 — Organizer workspace and event website

- [ ] Event creation and lifecycle.
- [ ] Organizer dashboard and collaboration roles.
- [ ] Public event page builder and templates.
- [ ] Draft/publish workflow and visibility controls.
- [ ] Public event routes and metadata.

## Milestone 4 — Guest management and invitations

- [ ] Guest and household management.
- [ ] CSV import/export and duplicate handling.
- [ ] Invitation recipient and token model.
- [ ] Guest RSVP flows and custom questions.
- [ ] Email delivery, reminders, and event-scoped QR invitations.
- [ ] Check-in workflow.

## Milestone 5 — Interactive seating planner

- [ ] Canvas viewport with pan, zoom, grid, and snap.
- [ ] Table and venue-object editor.
- [ ] Guest pool and drag/drop table assignment.
- [ ] Seat-level placement and capacity validation.
- [ ] Keep-together / keep-apart rules.
- [ ] RSVP synchronization.
- [ ] Undo/redo, autosave, and version history.
- [ ] PDF floor plan and CSV/PDF assignment reports.

## Milestone 6 — Wedding planning suite

- [ ] Checklists and timelines.
- [ ] Budget and expense tracking.
- [ ] Vendor contacts and documents.
- [ ] Event run-of-show.
- [ ] Collaboration notifications.

## Milestone 7 — Monetization and growth

- [ ] Free and paid entitlement model.
- [ ] Subscription checkout and billing portal.
- [ ] Premium templates and custom domains.
- [ ] Planner/business workspaces.
- [ ] Usage, cost, and abuse controls.

## Milestone 8 — Event-type expansion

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
