# Evendia access portals

Evendia uses one Supabase Auth identity system with separate entry points and strict authorization boundaries. Being able to sign in is not, by itself, permission to enter a portal.

## Organizer / tenant

- Entry: `/auth/sign-in`.
- Access: the signed-in user must have a workspace membership. Existing `owner`, `admin`, `planner`, `editor`, and `viewer` roles remain workspace-scoped.
- A workspace `admin` is not a global platform administrator.

## Event client

- Entry: `/client/sign-in`.
- Access: an active row in `public.event_client_members` for the signed-in user and an explicitly assigned event.
- The client portal is read-only and currently exposes an event brief (event name, type, date, venue, planning status, and public-facing event description). It does not expose the organizer workspace, guest contact records, invitations, internal notes, or seating controls.
- Only an event's workspace `owner` or `admin` can grant or revoke access through `public.set_event_client_access(event_id, client_user_id, active)`. The function confirms that the target already exists in Supabase Auth. It does not create an account or send email.
- RLS blocks event access when the membership is revoked or the event is archived.

## Guest

- Guests continue to use the recipient-specific `/i/[token]` invitation link.
- Guests do not need a password or account. The invitation token is a high-entropy bearer credential; only its SHA-256 hash is stored. Organizers can revoke or replace the link.
- The generic access chooser explains the invitation-link flow; there is no generic guest login route.

## Platform administrator

- Entry: `/admin/sign-in`.
- Global privilege is an explicit row in `public.platform_admins`; it is independent of workspace roles. Authenticated and anonymous browser roles have no table privileges and receive an explicit deny RLS policy.
- Password sign-in is followed by TOTP authenticator verification. `private.is_platform_admin()` requires both the explicit platform-admin grant and JWT assurance level `aal2`. The protected `/admin` layout checks that authorization again.
- Initial platform-admin provisioning is deliberately a privileged manual operation until a trusted platform-owner account and audited provisioning workflow are ready. After the intended Auth user has been created through a trusted process, run this in the Supabase SQL editor as a trusted database administrator:

```sql
insert into public.platform_admins (user_id)
values ('REPLACE_WITH_THE_AUTH_USER_UUID')
on conflict (user_id) do nothing;
```

- To remove global access, remove the intended row from `public.platform_admins` using the trusted SQL editor. Never substitute a workspace role.
- The current global admin page is a protected shell. Tenant directory, business-document verification, moderation, account support, and security audit tools are future work; the placeholders do not perform those operations.

## Release boundaries

- Public registration remains disabled until Auth redirect allowlists and verified SMTP delivery are configured. This milestone does not change SMTP, callback settings, or signup flags.
- The client assignment UI and client account invitation/onboarding flow are not implemented. At this stage, assignment is a server-authorized database function for an existing Auth user.
- No Auth users, client memberships, workspaces, events, guests, or test records were created for this milestone.
- Real authenticated organizer/client/admin browser acceptance remains pending until actual accounts are provisioned.
