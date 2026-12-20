undefined

## 2026-12-20 — Backup inventory coverage and deployment gate

**Outcome:** Closed a row-count coverage gap in the full-project backup utility and added a production-build safety gate. The project remains closed to public registration and outbound email.

### Backup inventory correction
- A read-only inventory found 39 public base tables in the production database. The backup utility previously counted only 27 of them explicitly, which meant its manifest did not provide row-count evidence for all current product areas even though the SQL data dump covered the public schema.
- Updated `scripts/backup/create-supabase-backup.mjs` to discover all public base tables from `information_schema.tables` and construct a quoted per-table count inventory dynamically.
- Added regression coverage for dynamic discovery and recorded the current 39-table inventory in the test.
- Executed a read-only SQL verification using the same VALUES/count pattern: 39 tables returned, with a count for every table. All 39 currently have zero rows.
- Production Storage inspection confirmed the three expected buckets, with zero objects in each; the eight Evendia `storage.objects` policies are present. The public event media bucket is intentionally public; event media and business-verification buckets remain private.

### Deployment ordering
- Updated the Vercel project build command to run `npm test && npm run typecheck && npm run build`. This makes a Vercel production build fail before Next.js compilation/deployment if the regression suite or TypeScript check fails.
- The Vercel project domains were re-read after the setting change and remained `evendia.vercel.app`, `evendia-kentbsece-7567.vercel.app`, and `evendia-git-main-kentbsece-7567.vercel.app`.
- The production deployment for commit `404dd65206bf165bd852c07c5f8cbbf960d1cb87` reached READY; GitHub Actions regression tests and TypeScript also passed for that commit. The build-gate setting was applied after that deployment, so its first execution evidence will come from the next production build.

### Repository protection status
- The GitHub repository still reports `main` as unprotected and the repository ruleset list is empty.
- The connected GitHub API returned 403 for the branch-protection endpoint, so this integration could not modify repository settings. Added `.github/MAIN_BRANCH_PROTECTION.md` with the exact owner-operated settings and the trade-off between direct-to-main delivery and PR-enforced required checks.
- Direct-to-main remains the current release model. The Vercel build command now gates production builds, but GitHub does not yet block branch deletion/force pushes or enforce PR-only updates. The repository owner must apply the branch rule manually.

### Remaining operational blockers
- The full encrypted production backup has not been executed; no GPG archive or off-site copy exists.
- The separate-project restore rehearsal has not been performed.
- Supabase Auth provider-level `Allow new users to sign up` remains unverified in the Dashboard.
- Legal/operator identity, approved retention, processor/cross-border disclosures, first administrator bootstrap, and real organizer/client browser UAT remain open.
- No users, workspaces, events, guests, requests, or Storage objects were created. No database migration or data mutation was applied.
