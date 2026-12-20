# First platform administrator provisioning

This is an operational bootstrap, not a public registration flow. Do not create or grant an administrator until the platform owner has selected and verified the intended account identity.

## Current production state

Evendia production currently has no Auth users, no workspaces, and no rows in `public.platform_admins`. The bootstrap is therefore prepared but intentionally not executed.

## Required sequence

1. The platform owner identifies the exact individual who will hold the first global administrator account. Confirm the identity and the email address through a trusted channel outside Evendia.
2. Create the Auth user through a trusted Supabase administrative process. Do not enable public registration for this. Confirm the account's email and copy its exact `auth.users.id`.
3. Have the person sign in to Evendia. The account must enroll and verify a TOTP authenticator. The administrator guard checks JWT assurance level `aal2`; a password-only session cannot enter the console.
4. As a trusted Supabase database administrator, open `supabase/operations/provision-first-platform-admin.sql`, replace both placeholders with the exact Auth UUID and confirmed email, review them, and execute the script once in the production SQL editor as `postgres`.
5. Ask the administrator to sign in again and complete authenticator verification. Confirm the overview, tenant directory, and administrator roster load successfully.

## Bootstrap safety properties

- The SQL requires the `postgres` database role.
- The specified Auth UUID must exist and have a confirmed email.
- The exact confirmed email must match the UUID, preventing accidental selection by display name alone.
- The script refuses to run if an administrator already exists or a previous bootstrap audit entry exists.
- The first grant has `granted_by = NULL` because no platform administrator existed to approve it; the audit entry identifies the actor as a trusted database operator.
- The SQL does not create an Auth user, enable public registration, send email, or modify SMTP/callback settings.
- Do not commit real Auth UUIDs or real account email addresses to the repository.

## Ongoing administrator access

After bootstrap, use `/admin/administrators` rather than manual SQL. Granting access requires an existing confirmed Auth email and a reason. Revocation requires a reason; self-revocation and removal of the final administrator are blocked. Each operation independently checks the acting administrator's AAL2 session and writes an audit entry.

When only one administrator remains, a second trusted operator should be provisioned through the AAL2-gated roster before the first account's access is retired. Never leave the platform with no administrator.

## Recovery

If the first account cannot complete MFA, do not weaken `private.is_platform_admin()` or bypass the AAL2 guard. Use the trusted database process to verify the account and recover the TOTP factor, then re-run the login/MFA checks. Do not create a second bootstrap grant to bypass a prior bootstrap record.
