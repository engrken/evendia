# Evendia — Public system showcase mode

**Mode:** Public, interactive, sample-only walkthrough. No account is needed to inspect the system.

## What visitors can explore

The public route \`/explore\` provides a guided walkthrough of:
- Organizer overview and event workspace.
- Event website presentation and publishing concepts.
- Guest directory, invitations, RSVP status, and response summaries.
- Visual seating plan, table capacity, and print-pack concepts.
- Event-client read-only portal.
- Guest invitation and RSVP experience.
- Platform operations, business verification, privacy/data-rights, support, and safety workflows.

All names, events, counts, and records in this explorer are fictional constants rendered in the browser. Its interactions only change local React component state. It does not read from Supabase, create a tenant, create an event, write guest data, send an invitation, or change any production setting.

## Login and protected workspaces

Production Vercel environment variable:
- \`EVENDIA_AUTH_LOGIN_ENABLED=false\`

While this flag is not the literal string \`true\`:
- Organizer, client, and administrator sign-in routes redirect to \`/explore\`.
- The OAuth/email callback does not exchange an authorization code into a browser session.
- Organizer, client, and administrator workspace layouts redirect before querying private workspace records.
- Client and workspace account-invitation acceptance is paused.
- Server-side sign-in, password recovery, and password-update actions fail closed.
- Sign-out returns the browser to the public explorer.

The separate public registration gate remains \`EVENDIA_AUTH_SIGNUP_ENABLED=false\`; outbound email remains disabled. This is an application-level access-mode switch. It does not delete Supabase users, revoke existing provider sessions, disable the Supabase Auth service for integrations outside this app, or change database RLS. Existing private data remains protected by its database authorization policies.

## Public routes that remain public by design

- \`/\`, \`/explore\`, \`/privacy\`, and \`/terms\`.
- Published event websites at \`/e/[slug]\`, limited to the host-approved published snapshot.
- Private guest invitation links at \`/i/[token]\`, which do not require guest accounts and continue to expose only the invitation's narrowly scoped fields.

The guest route remains invitation-token protected. The public explorer's guest example is fictional and is not a real invitation.

## Re-enable checklist

Do not reopen login by changing the Vercel flag alone. Before a separate owner-approved release:
1. Complete the controlled onboarding hard gates in \`docs/ONBOARDING_READINESS.md\`.
2. Confirm Supabase Auth provider signup settings and redirect allowlists directly in the dashboard.
3. Complete the encrypted production backup, independent off-site copy, and separate-project restore rehearsal.
4. Finalize legal identity, privacy contact/DPO details, terms, privacy notice, retention, processors, and cross-border disclosures.
5. Bootstrap the first platform administrator, verify TOTP/AAL2, then conduct real organizer/client browser acceptance.
6. Restore the protected layouts, sign-in pages, and callback flow in code and test the full authorization boundary before changing the flag to \`true\`.

The showcase must never be presented as a working production tenant or as an invitation to enter real guest details.
