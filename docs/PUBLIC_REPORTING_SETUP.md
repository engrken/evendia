# Public visitor reporting setup

Public visitor reports are implemented, but deliberately remain unavailable until real Cloudflare Turnstile keys are installed.

## 1. Create the production Turnstile widget

In the Cloudflare dashboard, open Turnstile and create a widget for the hostname:

- `evendia.vercel.app`
- Use Managed mode (Cloudflare determines whether an interactive challenge is needed).
- Save the Site Key and Secret Key securely.
- Do not use Cloudflare test keys for production.

The implementation binds the verification token to:
- Hostname: `evendia.vercel.app`
- Action: `public_event_report`
- Custom data: the exact public event website slug

The server validates all these values with Cloudflare Siteverify. Tokens are single-use and expire; a previously used or expired token must be replaced by a fresh challenge.

## 2. Configure Vercel (public Site Key only)

In the Evendia Vercel project, add this production-only environment variable:

```text
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<Cloudflare Site Key>
```

The Site Key is intentionally public and is embedded in the rendered widget. Do not put the Secret Key in a `NEXT_PUBLIC_*` variable.

After changing this variable, redeploy the production branch so the Next.js server-rendered public event page receives it.

## 3. Configure Supabase Edge Function Secrets (Secret Key only)

Open the Supabase project's Edge Function Secrets page:

https://supabase.com/dashboard/project/ydkspmhsxxmndbtsiohb/functions/secrets

Add:

```text
EVENDIA_TURNSTILE_SECRET_KEY=<Cloudflare Secret Key>
```

Do not store this secret in Git, Vercel, a browser, or a public support message. Supabase provides `SUPABASE_URL` and its server credential to Edge Functions automatically.

The deployed Edge Function is:

```text
submit-public-event-safety-report
```

A function secret change applies to subsequent function invocations; the function does not need a code redeploy merely to read a newly added secret.

## 4. Verify before announcing availability

After both keys are configured and the Vercel production deployment is ready:

1. Open an actual published event website at `https://evendia.vercel.app/e/<slug>`.
2. Expand **Report a concern privately** and complete the real Turnstile challenge.
3. Submit a harmless review test only against an event and report policy you explicitly designate; remove no audit rows, and do not bypass the event-scoped rate limits.
4. Confirm the report appears in `/admin/reports/public` for an AAL2 platform administrator.
5. Verify that invalid, expired, replayed, wrong-hostname, wrong-action, wrong-slug, and non-Cloudflare tokens are rejected.
6. Verify the event owner/organizer portal cannot read the public visitor report or audit tables.

Production currently has no events or administrator accounts, so a real end-to-end guest/admin acceptance check cannot be completed yet without real approved records.

## Supported hostname

The Edge Function currently permits only `https://evendia.vercel.app` as the browser Origin and only `evendia.vercel.app` as the Turnstile hostname. When Evendia adds a custom domain, update both allowlists, create/configure the Turnstile widget for that hostname, and regression-test the new origin before using it.
