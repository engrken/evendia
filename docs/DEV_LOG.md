## 2026-12-19 — Supabase backend project and tenant foundation

**Outcome:** Provisioned a dedicated Evendia Supabase project in Singapore, separate from GatherPlay, and established the first RLS-protected tenant schema.

### Infrastructure
- Supabase project: `evendia-prod` (`ydkspmhsxxmndbtsiohb`), region `ap-southeast-1`, PostgreSQL 17, Free quote $0/month at creation.
- Vercel production environment variables added: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The publishable key is encrypted in Vercel; no service-role/secret key was added.
- Existing GatherPlay Supabase project was not modified or reused.

### Database changes
- `profiles`, `workspaces`, `workspace_members`, and `events` tables created.
- RLS enabled on all four public tables.
- Workspace membership roles constrained to owner/admin/planner/editor/viewer.
- Workspace creation uses a restricted `private.create_workspace` function to atomically create the workspace and creator membership; direct membership writes are not exposed to clients.
- No guest, invitation, RSVP, payment, or real customer data is present.

### Application integration
- Added pinned Supabase SSR and JS SDK dependencies.
- Added browser/server Supabase client utilities and a Next.js root proxy for cookie refresh using `auth.getClaims()`.
- Registration/sign-in pages remain inactive until production Auth settings, callback URLs, SMTP, and full account-flow tests are completed.

### Verification
- Project status returned `ACTIVE_HEALTHY`.
- SQL verification confirmed RLS enabled on all four public application tables.
- Supabase issue checks completed; only informational index usage/foreign-key index findings were returned, no security findings in the current issue response.
- Full app typecheck/build and production deployment remain pending this commit; do not treat authentication or cloud event CRUD as live until those checks and subsequent implementation are complete.

### Remaining gates
- Commit matching SQL migration files into the repository.
- Run local typecheck/build and production deployment verification.
- Configure Auth site URL, redirect allowlist, email templates, and custom SMTP before opening registration.
- Implement server actions for workspace creation and event CRUD, then test cross-tenant RLS isolation.
- Add private event asset bucket policies and upload constraints before file uploads.
- Build guest/invitation/RSVP schema only after tenant authorization tests.


## 2026-12-19 — Authenticated organizer workspace and tenant isolation

**Outcome:** Added Supabase Auth server actions and account flows, protected organizer routes, and moved event creation/listing/detail editing to cloud-backed records. The production signup gate remains closed until email delivery is verified.

### Application changes
- Added password sign-in, email-confirmation callback, password-reset request, password update, and sign-out.
- Added a session guard for all `/dashboard` routes using verified `auth.getClaims()`.
- Added user profile display in the organizer shell.
- Added workspace bootstrap and server-side event create/update actions.
- Moved dashboard overview, event list, and event detail to Supabase queries scoped to the signed-in user's workspace memberships.
- Kept guests, invitations, RSVP, seating, and GatherPlay as previews; no real guest contact data is collected.

### Database security refinements
- Added an auth-user trigger that creates a private profile row.
- Public workspace creation remains `SECURITY INVOKER`; its database trigger atomically creates an owner membership.
- The elevated trigger function is inside the non-exposed `private` schema, has a fixed empty search path, validates the authenticated creator, and has no API execute grants.
- Public RPC execution is denied to `anon` and granted to `authenticated`.
- Consolidated workspace SELECT access into one policy to avoid redundant permissive-policy warnings.
- Cross-workspace access was tested using two synthetic accounts inside a transaction that was rolled back: each account saw only its own event; the first account could neither read nor update the second account's event.

### Production configuration
- Added production-only `NEXT_PUBLIC_SITE_URL`.
- Added production-only `EVENDIA_AUTH_SIGNUP_ENABLED=false`. Registration remains closed until custom SMTP and the Supabase Auth Site URL/redirect allowlist are configured.
- No service-role or secret key is present in public Vercel variables.

### Verification and remaining gates
- Database issue checks show no security warnings; remaining findings are informational unused-index recommendations.
- Two-account tenant isolation SQL simulation passed; all synthetic accounts and test rows were rolled back.
- Full Vercel typecheck/build and production runtime checks are required for this source commit.
- Verify Auth redirects and password-reset emails using actual mailboxes after custom SMTP and allowlist configuration.
- Do not enable guest PII, invitation tokens, RSVP persistence, or public registration until the email and security acceptance checks pass.
