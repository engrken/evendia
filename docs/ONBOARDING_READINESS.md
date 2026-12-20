# Evendia — Controlled Organizer and Client Onboarding

**Status:** Prepared for invitation-only pilot after owner sign-off. This is not authorization to enable public registration or SMTP.

## 1. Current onboarding model
- Public organizer registration is disabled.
- Client self-registration is disabled; an organizer creates a single-use client invitation link.
- SMTP and all outbound email delivery remain disabled. Do not promise confirmation, password-reset, invitation, reminder, or notification emails.
- A user must already have an Auth account with a confirmed email before manual invitation acceptance can work.
- Organizers and clients use separate portal entry points; platform administrators require an explicit grant and TOTP/AAL2.
- Guest RSVP links are separate from client account links and do not create accounts.
- No test accounts, workspace seeds, event records, or guest records should be added merely to make the dashboard look populated.

## 2. Pre-onboarding hard gates
- [ ] Operator legal identity, service address, privacy lead/DPO, privacy contact and emergency incident contact are published.
- [ ] Privacy Notice and Terms are reviewed and approved by Philippine privacy counsel; draft banners are removed only after the underlying details and versioned acknowledgement are ready.
- [ ] Privacy request handling, identity verification, escalation, statutory deadlines and retention schedule are approved.
- [ ] Processor/subprocessor list and cross-border transfer safeguards are reviewed and disclosed.
- [ ] In Supabase Dashboard, explicitly verify Auth > Settings > Allow new users to sign up is OFF. The Evendia server-action flag does not disable the direct Supabase Auth sign-up endpoint.
- [ ] Full encrypted production backup is completed, independently stored off-site, checksum-verified and restored to a separate approved project.
- [ ] Backup generations and retention/expiry are documented; restore reconciliation for later erasure/holds is tested.
- [ ] First platform administrator is manually provisioned using FIRST_PLATFORM_ADMIN.md, then TOTP/AAL2 and the administrator roster are verified.
- [ ] First organizer is manually provisioned through a trusted Supabase administrative process, with exact identity/email verification and a confirmed email. Public registration remains off.
- [ ] Organizer sign-in, legal acknowledgement, workspace creation, event creation, role boundaries, guest import, invitation rotation/revocation, RSVP, seating and export are accepted in a real browser session.
- [ ] Client account is provisioned only after a real event assignment is created; invite link is shared manually through an approved private channel and accepted with the exact verified email.
- [ ] Client read-only event scope, revoked access, privacy request, and in-app support are tested.
- [ ] Public website is reviewed for accidental PII before publish; cover-image consent and unpublish behavior are tested.
- [ ] Production Turnstile remains fail-closed until genuine Cloudflare keys are configured and a real challenge is verified. Public visitor safety reporting must not be described as live before this test.
- [ ] Production deployment is READY and smoke checks pass; no preview deployment or extra database branch is required.

## 3. Manual account provisioning runbook
1. Obtain owner approval and verify the intended individual's identity and email through a trusted channel outside Evendia.
2. Create the Auth user through the Supabase administrative interface/process; do not use the public sign-up page or invent credentials in chat. Require email confirmation and a secure password setup method supported by the current Auth configuration.
3. For the first platform administrator only, follow FIRST_PLATFORM_ADMIN.md exactly. Do not grant platform admin to a workspace owner by implication.
4. For an organizer, have the person sign in at /auth/sign-in. Confirm the mandatory Privacy Notice/Terms acknowledgement is recorded. The first organizer can create the initial workspace using the normal authenticated flow.
5. For a client, the organizer creates an event-scoped client invite from Client access. Share the link manually through a private channel. The client signs in at /client/sign-in using the exact verified email invited and accepts the one-time link.
6. Do not share a guest RSVP invitation as a client login link. Do not send bearer links in public posts or group chats.
7. Record onboarding completion in the restricted operator register: account reference, verifier, role, workspace/event scope, date, acknowledgement version, and access-review date. Avoid copying passwords, raw invitation tokens, or unnecessary personal details.

## 4. Role separation
| Portal | Entry | Grant source | Scope |
|---|---|---|---|
| Organizer | /auth/sign-in | Existing workspace membership | Workspace roles and their permitted event actions |
| Event client | /client/sign-in | Accepted event-scoped invitation | Read-only assigned active event brief |
| Guest | /i/[token] | Host-issued private invitation | Own invitation and allowed RSVP/report actions |
| Platform admin | /admin/sign-in | Explicit platform-admin grant + TOTP/AAL2 | Global operational queues and controls |

A workspace admin is not a platform administrator. A client is not a workspace member. Guest invitation access does not create an Auth account.

## 5. Pilot acceptance record
For each pilot organizer, record a pass/fail result for:
- Account sign-in and legal acknowledgement.
- Workspace isolation and role authorization.
- Event create/edit/archive/restore.
- Guest and household import, access restriction and export.
- Invitation creation, rotation, revocation and expiration.
- Public website publish/unpublish and approved media behavior.
- RSVP submission, duplicate/rate-limit handling and seating synchronization.
- Seating capacity, version restore and export.
- Support case creation and private reply.
- Guest/client privacy request intake, correct routing and audit history.
- Account/client revocation and subsequent access denial.

Do not use live guests to test. Use only organizer-approved synthetic records and remove them using a documented, authorized test-data procedure before the event is made live.

## 6. Stop conditions
- Cross-workspace data is visible or a client sees unassigned event data.
- Guest contact data appears on a public event page or in a client portal.
- An invitation token is exposed, reused after revocation, or accepted by the wrong account.
- A non-AAL2 account can access platform administration or private review queues.
- A privacy request cannot be routed to the responsible controller/operator.
- Backup or restore evidence is missing.
- A user expects automated email or public self-registration.
- Public visitor reporting appears enabled without verified Turnstile configuration.

## 7. Activation policy
The following must remain false/off until separately approved and tested:
- EVENDIA_AUTH_SIGNUP_ENABLED=false
- EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED=false
- SMTP provider configuration: absent/disabled
- Supabase Auth email provider SMTP: must be confirmed disabled in the Supabase Dashboard before pilot onboarding
- Public registration: disabled

Do not set any of these values to true as part of this onboarding-preparation milestone. Enabling email delivery or public registration requires a separate explicit owner decision, verified SMTP credentials, Auth Site URL/redirect allowlist checks, real mailbox tests, rate limits, abuse monitoring, and a rollback plan.