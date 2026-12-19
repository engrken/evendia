
# Evendia — Architecture Decisions

## ADR-001 — Separate application and data ownership
**Status:** Accepted

Evendia has its own GitHub repository, Vercel project, and production hostname. Do not reuse SAGA Portal, ROAM PH, CLEAR, PerQuest, or GatherPlay application databases.

## ADR-002 — Database provisioning through Vercel Marketplace remains an alternative
**Status:** Open

The connected Neon organization is managed by Vercel Marketplace. Direct Neon API project creation was rejected with: action restricted, organization is managed by Vercel. The installed Vercel integration exposes its product configuration but not the resource-creation operation in the available tool surface. Do not bypass this ownership boundary.

## ADR-003 — Browser-only organizer preview
**Status:** Accepted as temporary product-preview behavior

Event creation in the current preview stores event drafts in the visitor's browser local storage. It is not cloud-backed, synchronized, private-account scoped, or available to guests on another device. The UI must display this limitation prominently. The preview must not collect real guest data, passwords, payment details, or other sensitive information.

## ADR-004 — Isolated Supabase project is the proposed application backend
**Status:** Pending user organization selection

The only Supabase organization visible to the connected account is GatherPlay. A cost lookup for a new project returned $0/month under the current plan. Creating an Evendia project inside that organization creates a distinct Supabase project/database; it does not reuse GatherPlay's existing database tables. The project has not been created.

Before provisioning:
- Confirm the target organization is GatherPlay.
- Use @supabase/ssr and @supabase/supabase-js for cookie-based Next.js Auth.
- Use RLS on all tenant-owned tables in exposed schemas.
- Keep the Supabase secret key server-only; expose only the publishable key.
- Verify signup, login, logout, reload, protected routes, and tenant isolation before enabling real guest records.

The organizer, guest-list, and seating pages currently use fictional sample data only.


## ADR-005 — Browser-local persistence for the seating prototype
**Status:** Accepted for prototype only

The seating demonstration stores its fictional table layout and guest assignments in versioned browser local storage so the demo can be resumed after a refresh on the same browser/device. Restored data is validated against the demo roster, supported table shapes, capacity choices, assignment uniqueness, and the table limit. Invalid or unreadable stored state falls back to the initial sample plan.

This is not cloud persistence, account storage, a backup, or a supported way to store real guest information. The UI must state that the data remains in the current browser and is not synchronized or shared. Production seating persistence remains blocked on dedicated backend provisioning, authenticated organizer identity, tenant/event authorization, and server-side validation.
