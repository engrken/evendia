# Evendia — Product Requirements (Baseline)

**Document status:** Initial baseline  
**Product:** Evendia  
**Positioning:** A thoughtful home for every celebration.  
**Initial market:** Weddings, with a platform foundation for other event types.

## 1. Product vision

Evendia brings event websites, invitations, guest records, RSVP collection, seating plans, and planning workflows into one coordinated experience. The product should be approachable for couples planning one event and scalable for professional planners managing multiple clients.

## 2. Audiences

- **Hosts / couples:** Create and publish an event, invite guests, collect RSVPs, and coordinate the celebration.
- **Co-hosts / collaborators:** Help manage an event with explicit permissions.
- **Guests:** View public event information and respond to their invitation without needing an organizer account.
- **Professional planners:** Manage multiple events and client workspaces.
- **Platform operators:** Support accounts, plans, abuse reports, platform configuration, and service health.

## 3. Product principles

1. One event record is the source of truth for guest, invitation, RSVP, and seating data.
2. Private guest information is private by default.
3. Public event pages expose only host-approved information.
4. Every organizer action must be scoped to an event and authorized role.
5. Important changes to guest lists, RSVPs, and seating plans should be traceable.
6. The organizer experience should work best on desktop/tablet; guest flows must be mobile-first.
7. Avoid collecting personal data that is not needed for the event.
8. Planned functionality must not be marketed as live until built and verified.

## 4. Initial wedding experience

### 4.1 Event website builder

- Public event page with customizable title, story, date, schedule, venue, travel notes, FAQs, gallery, and contact instructions.
- Reusable templates with controlled theme settings.
- Draft and published states.
- Preview before publishing.
- Public page slug and future custom-domain support.
- Section-level visibility controls.
- Accessible responsive layouts and image optimization.

### 4.2 Guest management

- Guest records and household/group relationships.
- Guest categories, including family, friends, entourage, and principal sponsors.
- Plus-one allowance and named companion support.
- Invitation status, RSVP status, and organizer notes.
- CSV import/export with validation and duplicate detection.
- Search, filters, and bulk actions.
- Multiple event functions (ceremony, reception, after-party) with separate invitation scopes.

### 4.3 Invitations and RSVP

- Unique, hard-to-guess invitation response links or tokens.
- Guest-specific RSVP, party size, attendance, meal selection, and custom questions.
- Dietary and accessibility requirements.
- RSVP deadlines and reminder workflows.
- Change history and organizer override with audit trail.
- Prevent duplicate submissions and unauthorized guest record access.
- QR code support for invitation lookup and event check-in; QR payloads must not contain sensitive guest data.

### 4.4 Wedding seating planner

- Multiple seating charts/rooms per event.
- Venue canvas with dimensions, zoom, pan, grid, snapping, and accessible controls.
- Table types: round, square, rectangle, oval, banquet, U-shaped, head table, and sweetheart table.
- Individual seat positions and configurable capacity.
- Venue objects such as stage, dance floor, entrance, buffet, bar, cake table, photo booth, and custom objects.
- Drag-and-drop guest and table placement with keyboard-accessible alternatives.
- Assign by table or specific seat.
- Unassigned guest pool and capacity warnings.
- Constraints: keep together, keep separate, household preference, accessibility needs, and table-specific rules.
- RSVP synchronization that does not silently overwrite a planner's manual choices.
- Automatic seating suggestions must be explainable, reversible, and never silently publish a plan.
- Undo/redo, autosave, named versions, compare, and restore.
- Exports: room layout PDF, table/seat assignment list, coordinator list, and caterer meal/dietary count.
- Clear distinction between draft seating and final published seating.

### 4.5 Guest invitation experience

- Each invitation recipient receives an opaque, revocable link scoped to one event and recipient.
- The guest view presents only host-approved event details, the recipient's permitted party size, response deadline, and allowed functions.
- A guest can accept, decline, or update a response according to the host's policy.
- Public links must not expose names, email addresses, phone numbers, internal IDs, or raw database identifiers.
- Unknown, revoked, expired, or already-used one-time links must fail safely without revealing whether another guest exists.
- The page must be mobile-first, accessible, and usable without an organizer account.
- RSVP submissions must be rate-limited, idempotent, validated server-side, and audited.

### 4.6 Event-day games and activities (GatherPlay integration)

- Organizers may optionally create and operate a game session linked to an event.
- The guest invitation view may expose a Join game action only while the organizer has an active session.
- Initial integration target: GatherPlay Human Bingo. Other games remain subject to GatherPlay's own release readiness.
- Guests must not need a separate organizer account; a short-lived event-scoped handoff grants access only to the intended session.
- Evendia remains authoritative for event, guest, invitation, consent, and RSVP data. GatherPlay owns game sessions, player participation state, game events, and results.
- Do not share database credentials or create direct cross-database reads. Use authenticated server-to-server APIs and minimal pseudonymous participant references.
- Game participation is optional and must not affect event attendance or RSVP status.

### 4.7 Planning tools

- Checklist and due dates.
- Budget categories, planned/actual amounts, and payment status.
- Vendor directory and contact details.
- Event run-of-show and schedule.
- Document and contract storage, subject to access controls and retention rules.
- Collaboration and task assignment.

### 4.6 Registry and gifts

- Gift registry and cash contribution records are future capabilities.
- Payment-provider integrations require provider approval, fee disclosure, refund workflows, and compliance review.
- Never store raw card details in Evendia.

## 5. Multi-event expansion

After the wedding workflow is stable, support reusable event templates for birthdays, anniversaries, graduations, family reunions, conferences, and corporate events. Event-specific fields should be modeled as configurable modules rather than hard-coded into the core event record.

## 6. Non-functional requirements

- Tenant isolation and event-scoped authorization.
- Secure authentication and account recovery.
- Encryption in transit and provider-supported encryption at rest.
- Rate limits and abuse protection for public RSVP endpoints.
- Audit records for security-sensitive and high-impact organizer changes.
- Data export, deletion request, and retention policies.
- Accessible keyboard navigation, semantic structure, and sufficient contrast.
- Responsive guest pages and organizer dashboards.
- Reliable backups and documented recovery procedures.
- Observability for application errors, deployment health, and operational cost.
- Data minimization for minors and sensitive guest details.

## 7. MVP release gates

The product is not ready for real customer data until:
- Authentication and session handling are verified.
- Tenant and event authorization tests pass.
- RSVP links cannot enumerate or expose other guests.
- Invitation tokens are opaque, scoped, revocable, and protected against replay and brute-force attempts.
- Guest invitation pages expose only explicitly published event information.
- Optional GatherPlay game access is event/session scoped and does not expose guest contact data.
- Public/private event field boundaries are enforced server-side.
- Guest import, duplicate detection, and export are tested.
- Seating capacity and assignment invariants are validated server-side.
- Backup, restore, data export, and deletion procedures are documented.
- Privacy notice, terms, and support channels are published.
- Production build and smoke checks pass.

## 8. Out of scope for the first public foundation release

- Real payments or cash-gift processing.
- Public vendor marketplace and commissions.
- SMS/WhatsApp delivery without provider selection and cost controls.
- AI-generated guest seating without explicit constraints and human approval.
- Mobile native apps.


## 11. Tenant business verification and trust

- Workspace owners/admins can submit registered business details and supporting evidence from a dedicated workspace verification area.
- Accepted authorities include DTI, SEC, CDA, BIR, LGU, and other recognized issuers. Evidence is limited to PDF, JPG, and PNG files, up to five files and 10 MB each.
- Business evidence must remain in a private storage bucket. Only the submitting workspace's owners/admins and platform administrators with an AAL2 authenticator session may access it.
- Submission, document changes, and platform review decisions must be auditable. Review decisions include verified, changes requested, and not approved.
- A verified status means Evendia reviewed the supplied documents; it is not a government endorsement, legal opinion, guarantee of service quality, or a numeric trust score.


## 12. Individual guest and client data-rights requests

- A guest with a current private invitation can submit an event-scoped request for access, rectification, erasure, restriction, objection, portability, or other privacy support. The invitation token is validated server-side and hashed for lookup; it is never stored with the request. Submissions are invitation-rate-limited.
- A signed-in client with active event-client access can submit an account-level request or scope it to an event currently assigned to that account. Clients can review and withdraw an open request.
- Guest requests are visible to the relevant workspace owner/admin and the AAL2 platform privacy queue. Client requests are visible to the requester and the AAL2 platform privacy queue; they are not exposed to event hosts.
- Request details are bounded and should contain only information needed to identify the request scope. Direct browser table access is revoked; access is through narrowly scoped authorization functions.
- Review status is not proof of identity or authority and is not execution of access disclosure, correction, restriction, portability, or erasure. Substantive actions require separate identity/scope checks, applicable retention/legal-hold review, and a documented operator procedure.
- No request triggers automatic data export, disclosure, account deletion, guest deletion, event deletion, or retention purge.
