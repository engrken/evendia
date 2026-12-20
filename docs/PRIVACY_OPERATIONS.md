# Evendia — Operational Privacy Procedures

**Status:** Operator procedure draft — internal use until the operator identity, designated privacy lead, contact channels, and Philippine legal review are completed.
**Production boundary:** SMTP and public self-registration remain disabled. Nothing here authorizes either to be enabled.

## 1. Roles and accountability

Before real customer onboarding, the platform owner must record and approve:
- Legal name of the person/entity operating Evendia and its registered/service address.
- Named Privacy Lead / Data Protection Officer (DPO), deputy, and secure contact details.
- Named platform security incident lead and backup.
- Authorized platform administrators with TOTP/AAL2 access.
- The contractual role of the Evendia operator and each organizer for each processing purpose. Do not assume every organizer is a controller or every Evendia activity is processor activity without reviewing the actual relationship.
- Approved support channel, privacy request channel, and emergency escalation channel.

Until those fields are completed, the public Privacy Notice and Terms remain drafts. Do not invent or publish placeholder contact details as if they were real.

## 2. Data inventory and minimization

Maintain a register of the data categories actually used:

| Category | Examples | Access boundary |
|---|---|---|
| Account and security | Auth identity, email, profile name, session/MFA metadata | Account holder; restricted platform operations |
| Workspace and business | Workspace details, roles, business verification and supporting documents | Assigned workspace owners/admins; platform review at AAL2 |
| Event and website | Event facts, public-page snapshots, host-approved public cover | Workspace roles; public snapshot only after host publish |
| Guest and RSVP | Guest name/contact, household, invitation, RSVP and plus-one | Authorized workspace roles; guest bearer link only for its recipient scope |
| Seating and audit | Tables, seats, assignments, version/change history | Authorized workspace roles; minimize PII in audit |
| Support, privacy and safety | Case messages, rights requests, safety reports, review notes | Requester-scoped or AAL2 platform queue as implemented |
| Backups | Database exports, Auth data, private and public Storage objects | Named backup custodians only; encrypted and off-site |

Do not collect government IDs, health details, payment-card data, or other sensitive information in free-text notes unless a documented necessity, lawful basis, and notice have been reviewed. Business-verification files belong only in the private verification bucket. Guest records and private event media must never be copied to public storage without the host's explicit action/consent.

## 3. Privacy request intake and response

### Intake routes
- Guest: submit through the active private invitation. The invitation is validated server-side; raw token is not stored in the request.
- Event client: submit from the authenticated client privacy page; account/event scope is restricted to active client assignment.
- Organizer/workspace owner: submit a workspace erasure request from the owner-only workspace page.
- Organizer response to guest: workspace owner/admin handles the guest request in the workspace privacy queue.
- Evendia platform review: platform privacy queue; AAL2 is required for platform decisions.
- A guest without a valid invitation, or a person unable to use an account route, must use the published direct privacy contact once the operator has supplied it. Do not ask them to send IDs or sensitive documents through an unapproved channel.

### Procedure
1. **Log and acknowledge.** Record receipt date/time, source route, request type, affected account/workspace/event, and a case reference. Do not copy the invitation bearer token into notes or external tickets. The in-app intake and audit record is the system of record.
2. **Triage and route.** Determine whether the request concerns Evendia's own account/security processing or event data controlled by an organizer. Route guest/event-data requests to the relevant workspace owner/admin and platform oversight. Route client account requests to the platform privacy lead.
3. **Verify identity and authority proportionately.** For clients, use the authenticated account and current event assignment. For guests, confirm that the active invitation is valid and relates to the affected guest; an invitation proves link possession, not necessarily all legal identity or authority. For workspace requests, confirm the current owner/admin role and scope. Request additional evidence only when reasonably necessary, through a secure channel, and retain it only as approved.
4. **Clarify scope.** Identify the relevant data subject, event/workspace, requested right, date range, and whether the request concerns records controlled by the organizer, the Evendia operator, or both. Avoid broad searches across unrelated tenants.
5. **Check constraints.** Review applicable law, contract, other individuals' rights, security, retention schedule, legal holds, active disputes, and backup limitations. Escalate uncertainty to the privacy lead/legal counsel.
6. **Prepare a separate action plan.** For access/portability, identify a safe export format and recipient-verification method. For rectification, identify exact fields and authoritative source. For erasure/blocking, identify each system and object, audit obligations, legal holds, derived copies, Storage files, and backup expiry behavior. Never delete data merely because a workflow status says fulfilled or completed.
7. **Approve and execute.** The responsible controller/organizer approves event-data actions; the operator approves platform-account actions. A second authorized reviewer should approve irreversible bulk changes. Execute narrowly, record exactly what changed, and preserve required audit evidence without duplicating unnecessary PII.
8. **Respond securely.** Use the approved privacy contact or an authenticated portal. Disclose only to the verified requester or authorized representative. Explain completed actions, partial refusal/limits, reasons where legally permitted, and escalation/complaint options.
9. **Close and audit.** Record the date, response method, reviewer, action evidence, any refusal/hold rationale, and follow-up. A review status alone is not fulfillment.

### Internal service targets (not a statement of statutory deadlines)
- Triage new privacy requests within 2 business days.
- Acknowledge receipt and identify the responsible party within 5 business days where a secure response channel exists.
- Target a substantive response within 15 calendar days where practicable, or send a reasoned progress update and revised target.
- Escalate immediately to the privacy lead if a statutory, contractual, regulator, or court deadline may be shorter. The privacy lead/legal counsel must validate the applicable deadline and any extension rules before this procedure is approved.

## 4. Retention schedule — approval required

The following is a proposed decision register, not an approved deletion schedule. The owner and privacy lead must choose and document a period for every category before customer onboarding. No automated purge job currently exists; do not implement one until the schedule, legal holds, backup expiry, and recovery tests are approved.

| Data category | Proposed retention trigger / decision required |
|---|---|
| Auth accounts and profiles | While active; define closure/inactivity handling, legal/accounting/security exceptions |
| Workspace, events, guest, household, RSVP and seating records | While workspace/event service is active; define customer closure and post-event retention window |
| Business verification documents | Define review completion plus dispute/fraud/legal retention window; restrict access and signed URLs |
| Invitation hashes and invitation metadata | Until expiry/revocation plus a defined abuse/audit period |
| Support cases and safety reports | Define closure plus a defined security/legal evidence period |
| Privacy request content and audit | Define statutory/accountability retention and minimization rules |
| Security/deployment logs | Obtain provider retention details; define access and review windows |
| Backups and object copies | Set generation count, expiry, off-site lifecycle, and deletion verification; a restored backup must reapply deletion/hold records where required |
| Legal holds | Retain only the scoped records required by the hold; record owner, reason, start, review date and release authority |

Do not label a proposed period as a legal requirement without counsel confirming the rule. Backups are not an excuse to retain data indefinitely; document how expired backup generations are destroyed and how an approved erasure/hold is reconciled after restore.

## 5. Security incident and personal data breach response
1. Report suspected unauthorized access, disclosure, loss, alteration, ransomware, exposed invitation, misdirected export, or compromised administrator account immediately to the security lead and privacy lead using the approved emergency channel.
2. Create an incident record with discovery time, reporter, systems, affected tenant/event scope, initial facts, and actions. Preserve evidence; do not paste secrets, tokens, or guest data into public issues or chat.
3. Contain proportionately: revoke/rotate affected credentials or invitation links, disable compromised access, isolate affected integration/storage paths, and prevent further disclosure. Preserve logs and relevant evidence before cleanup.
4. Assess the data categories, number and vulnerability of affected people, likelihood/severity of harm, exposure duration, access evidence, and whether the event meets mandatory notification criteria.
5. The privacy lead determines the controller/processor responsibilities and coordinates with the relevant organizer/controller and service providers. Provider incident reporting obligations must be covered by written processor terms.
6. Where notification is required, Philippine NPC guidance describes a 72-hour notification window from knowledge or reasonable belief of a qualifying breach; affected individuals may also require notification within 72 hours where the applicable criteria are met. A full report may be due within five days under the applicable rule. Confirm the current rule and case-specific applicability with counsel; do not wait for complete forensic certainty before escalation.
7. Record notification decisions, evidence, containment, recovery, lessons learned, and any required annual incident reporting. Conduct a post-incident review and track corrective actions.

Official references: [NPC breach reporting](https://privacy.gov.ph/pips-and-pics/breach-reporting/), [NPC exercising breach reporting procedures](https://privacy.gov.ph/exercising-breach-reporting-procedures/), and [Data Privacy Act of 2012](https://privacy.gov.ph/data-privacy-act/).

## 6. Access control and operator hygiene
- Use named accounts; no shared platform-admin credentials.
- Platform administration requires explicit grants and TOTP/AAL2. Review the roster quarterly and on role changes.
- Remove access promptly when an organizer, client, contractor, or operator no longer needs it. Preserve owner-managed Drive/external-provider permissions unless the owner explicitly authorizes a change.
- Review business verification and private file access only when needed; use short-lived signed URLs and never copy supporting files into public storage.
- Do not place Supabase service-role keys in browser variables, source code, issue comments, or client-visible settings.
- Do not expose private guest, client, support, privacy, or safety tables directly through the Data API.
- Treat public event pages as intentionally public; search indexing remains disabled by default and does not replace host review of published fields.
- Review platform security advisories and deployment errors before each onboarding batch.

## 7. Backup, recovery and deletion interaction
- Follow [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md); event ZIP export is not a full-system backup.
- Before onboarding real customer data, complete one full encrypted production backup, verify an independent private off-site copy, and restore it to a separate approved project.
- Record backup custodian, date, source project, archive checksum, off-site location identifier (not credentials), encryption-key custodian, and restore test result.
- Do not store backups in the same Supabase project or public GitHub repository as the live data.
- Define and approve backup generations/retention before enabling automatic deletion. A backup restore must not silently resurrect data that was validly erased or restricted after the backup; maintain an authorized post-backup action ledger and reconcile it before restored data is made available.

## 8. Periodic governance review
- Monthly: open privacy requests, overdue cases, support/safety queue, admin roster, provider incidents and backup status.
- Quarterly: access review, data inventory, public-page exposure review, provider/subprocessor register, retention decisions, and tabletop incident exercise.
- Annually and on material change: legal review, privacy notice/terms versions, processing purpose/lawful basis, cross-border transfers, processor agreements, and training.
- Each review records date, participants, decisions, evidence, owners, and due dates.

## 9. Approval record
Do not mark this procedure approved until the operator completes and signs:
- Operator legal identity and service address.
- Privacy lead/DPO and deputy.
- Secure privacy and incident contact channels.
- Category-specific retention periods and backup expiry.
- Processor/subprocessor agreements and cross-border safeguards.
- Applicable rights-request timelines and identity-verification rules.
- Philippine privacy counsel review.