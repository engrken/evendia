# Evendia

**Plan. Celebrate. Remember.**

Evendia is an event-management SaaS platform designed to bring event websites, invitations, guest management, RSVPs, seating plans, and planning workflows together. The initial experience is wedding-first, with additional event types planned.

## Production
- Web app: https://evendia.vercel.app
- Repository: https://github.com/engrken/evendia
- Backend: dedicated Supabase project evendia-prod in Singapore.

## Product status
Organizer password sign-in and private cloud-backed events are implemented. Events support reversible archive and restore; hard deletion is not exposed. Public account registration remains disabled pending verified custom email delivery and Auth redirect configuration. Event-specific guest directory and invitation screens are connected to cloud event records, but guest names, invitation tokens, and RSVP examples remain fictional browser-local previews. They are not shareable live invitations and do not collect or persist real guest contact data. Seating and GatherPlay modules remain demonstrations.

## Technology
- Next.js App Router / React / TypeScript
- Vercel production hosting
- Supabase PostgreSQL and Auth; private Storage buckets are planned
- GitHub main branch as source of truth

## Local development
Requirements: Node.js 24.x and npm.
Run npm install, then npm run dev.
Before release, run npm run typecheck and npm run build.

## Release principles
- Keep main as the production source of truth.
- Avoid unnecessary preview builds and database branches.
- Never commit database credentials or private environment files.
- Enforce tenant access at database RLS and server action boundaries.
- Keep guest and event information private by default.
- Do not market planned workflows as live before they are implemented and verified.
