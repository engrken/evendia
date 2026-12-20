# Evendia — Workspaces and Ownership

## Active workspace

The organizer can belong to more than one workspace. The sidebar selector changes the active workspace used for event browsing, event creation, team management, and business verification.

The selected workspace ID is stored in a server-set HttpOnly cookie. The switch action checks that the signed-in user is currently a member before updating the cookie. The cookie is a navigation preference, not an authorization token: all Supabase queries and database RPCs continue to enforce membership and role authorization.

A new workspace is created with the existing atomic workspace-creation RPC. The creator becomes its initial owner and the new workspace is selected in the current session. No email is sent and no Auth account is created by this flow.

## Ownership roles

- Each workspace has exactly one current owner, enforced by a partial unique database index on workspace_members where role='owner'.
- The workspace creator field remains immutable provenance. Current ownership is represented by the active owner membership.
- Workspace admins can manage ordinary team invitations and roles but cannot initiate ownership transfer or grant themselves owner.
- The current owner may nominate an existing non-owner member.
- The nominated member must sign in to their own account and explicitly accept or decline the offer.
- Ownership offers expire after seven days. The current owner can cancel a pending offer.
- Acceptance occurs in one database transaction: the previous owner becomes an admin and the recipient becomes owner. A database constraint prevents two owner memberships from coexisting.
- The transfer record retains its status and the requesting/target user references. The table has RLS enabled and no direct browser Data API privileges; changes are through authenticated RPCs that independently verify actor and target.

## Operational boundary

This feature is deployed, but production currently has no Auth users or workspace records. Actual switching between multiple owned workspaces and end-to-end ownership acceptance cannot be exercised until real organizer accounts and memberships exist. No test accounts or workspace seeds were added. SMTP, public registration, and GatherPlay remain unchanged.
