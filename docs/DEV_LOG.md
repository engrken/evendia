# Evendia — Development Log

## 2026-12-19 — Persistent seating demo and sample consistency

**Outcome:** Improved the organizer prototype without introducing a database dependency or enabling real guest-data collection.

### Changed paths
- `lib/seating-demo.ts` — added versioned browser-local seating storage, schema checks, capacity/assignment validation, and safe fallback to the fictional default plan.
- `app/dashboard/seating/page.tsx` — restores and saves the demo layout across refreshes, clarifies browser-only behavior, announces planner status accessibly, and avoids duplicate table labels after removals.
- `app/dashboard/guests/page.tsx` — aligns the sample wedding label with Emma & Liam.
- `docs/ROADMAP.md`, `docs/DECISIONS.md`, and `README.md` — records the completed prototype behavior and its privacy boundary.

### Acceptance criteria
- A valid sample seating arrangement can be modified and restored after a page refresh in the same browser.
- Invalid stored data is rejected and the initial sample arrangement is used instead.
- Guest assignments cannot be duplicated across tables, declined sample guests cannot be seated, and table capacities remain enforced by the restored-state validator.
- The demo remains limited to fictional sample people and browser-local state.
- No database project, API credential, preview branch, or real guest record is introduced.

### Verification and release
- TypeScript and production compilation are verified through the Vercel production build for this main-branch commit.
- Production routes are checked after deployment for successful responses.
- The interactive persistence flow is implemented for in-browser use; no separate automated browser-session test suite is currently configured.

### Remaining limitations
- Browser storage is device/browser-specific and can be cleared by the user or browser settings.
- No account sync, cloud backup, multi-user collaboration, or production guest-data storage is available.
- Production seating remains gated on isolated backend provisioning, authentication, tenant/event authorization, and server-side invariants.
