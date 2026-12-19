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
