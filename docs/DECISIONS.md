
# Evendia — Architecture Decisions

## ADR-001 — Separate application and data ownership

**Status:** Accepted

Evendia has its own GitHub repository, Vercel project, and production hostname. Do not reuse SAGA Portal, ROAM PH, CLEAR, PerQuest, or GatherPlay application databases.

## ADR-002 — Database provisioning is pending Vercel Marketplace resource access

**Status:** Open / blocked

The connected Neon organization is managed by Vercel Marketplace. Direct Neon API project creation was rejected with: `action restricted; reason: organization is managed by Vercel`.

The installed Vercel Neon integration can be inspected and its Free plan and product metadata read, but the currently exposed Vercel tool surface does not include its resource-provisioning action. The connected Supabase organization is GatherPlay and its existing project belongs to GatherPlay; it must not be reused for Evendia.

Decision:
- Do not place Evendia tables in another application's database.
- Do not ask organizers to enter credentials into a static/demo form.
- Keep organizer event creation explicitly browser-local and for product preview only.
- Provision an isolated Evendia database through the authorized Vercel Marketplace resource flow when available, or select another provider with explicit project/organization approval.
- After provisioning, configure managed authentication, trusted production origin, production email delivery, and least-privilege application access before accepting real organizer or guest data.

## ADR-003 — Browser-only organizer preview

**Status:** Accepted as temporary product-preview behavior

Event creation in the current preview stores event drafts in the visitor's browser local storage. It is not cloud-backed, synchronized, private-account scoped, or available to guests on another device. The UI must display this limitation prominently. The preview must not collect guest data, passwords, payment details, or other sensitive information.

This behavior will be removed or migrated when authenticated, server-side event persistence is ready.
