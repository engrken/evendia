# Evendia access portals

Evendia uses one Supabase Auth identity system with separate entry points and strict authorization boundaries. Being able to sign in is not, by itself, permission to enter a portal.

## Organizer / tenant

- Entry: `/auth/sign-in`.
- Access: the signed-in user must have a workspace membership. Existing `owner`, `admin`, `planner`, `editor`, and `viewer` roles remain workspace-scoped.
- A workspace `admin` is not a global platform administrator.

## Event client

- Entry: `/client/sign-in`; invitation acceptance: `/client-invites/[token]`.
- An event's workspace owner/admin enters a client email in the event's **Client access** module and creates a private link. A newly created link replaces any prior pending link for that event/email.
- Links are 256-bit random tokens. The database stores only a SHA-256 digest. Links expire after 30 days, are single-use for acceptance, and can be revoked before use. The raw token is shown to the organizer once for manual sharing.
- Evendia does not send email and does not create an Auth account. The host must share the link through a private channel. Public registration remains disabled; the recipient must already have a Supabase Auth account with that exact email address confirmed.
- A recipient signs in with the invited email, then explicitly accepts. The database verifies the authenticated user, confirmed email, token hash, pending status, expiry, and non-archived event before granting access.
- The anonymous invitation-preview RPC exposes only the event brief associated with a valid token. Its implementation is isolated in a dedicated non-PostgREST-exposed schema; anonymous execution is granted only to that single preview function. The general private schema and invitation tables remain protected.
- The client portal is read-only and currently exposes the event brief (event name, type, date, venue, planning status, and public-facing event description). It does not expose the organizer workspace, guest contact records, invitations, internal notes, or seating controls.
- Owners/admins can list active clients and pending invitations and revoke either membership or a pending link. Revoked or accepted links cannot be reused.
- Direct writes to the client membership and invitation tables are blocked; access changes occur only through role-checked database functions.

## Guest

- Guests continue to use the recipient-specific `/i/[token]` invitation link.
- Guests do not need a password or account. The invitation token is a high-entropy bearer credential; only its SHA-256 hash is stored. Organizers can revoke or replace the link.
- Guest RSVP invitation links remain separate from client account invitations.

## Platform administrator

- Entry: `/admin/sign-in`.
- Global privilege is an explicit row in `public.platform_admins`; it is independent of workspace roles. The table and administrator audit log have no direct browser Data API grants.
- Password sign-in is followed by TOTP authenticator verification. `private.is_platform_admin()` requires both the explicit platform-admin grant and JWT assurance level `aal2`. The protected `/admin` layout and each database management function check that authorization again.
- The initial administrator is provisioned only through the trusted manual bootstrap in [First platform administrator](FIRST_PLATFORM_ADMIN.md) and `supabase/operations/provision-first-platform-admin.sql`. Create and confirm the exact Auth user first, then execute the one-time SQL grant before the person signs in to `/admin/sign-in`; the admin MFA page is intentionally inaccessible until the grant exists. The SQL refuses to run once an administrator or prior bootstrap record exists. It does not create an account or grant based on a name/email guess.
- After the first account completes TOTP verification, the **Administrators** module can grant access to another existing, confirmed Auth account by exact email, or revoke a grant with a mandatory reason. It never sends invitations or creates Auth accounts. Every grant/revoke is recorded in `platform_admin_audit`.
- The console prevents self-revocation and prevents removal of the last administrator. Another AAL2-verified administrator must remove an account's access.
- The protected admin area includes a tenant directory, business verification queue, private supporting-document review, and administrator roster. Reviewers use short-lived document URLs; database functions check AAL2 again for tenant listing, document retrieval, verification decisions, and administrator changes.
## Release boundaries

- Public registration remains disabled until Auth redirect allowlists and verified SMTP delivery are configured. This milestone does not change SMTP, callback settings, or signup flags.
- No email is sent for client account links. The organizer must share the generated invitation link manually.
- No Auth users, client memberships, client invitations, workspaces, events, guests, or test records were created for this milestone.
- Real authenticated organizer/client browser acceptance remains pending until actual accounts and event records are provisioned.
