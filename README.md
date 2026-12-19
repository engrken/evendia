# Evendia

**Plan. Celebrate. Remember.**

Evendia is an event-management SaaS platform designed to bring event websites, invitations, guest management, RSVPs, seating plans, and planning workflows together.

The first complete product experience will focus on weddings. The shared platform architecture is intended to support birthdays, graduations, reunions, conferences, and other event types over time.

## Product status

The production site currently includes the public landing page and an organizer preview with browser-local event drafts, a fictional guest directory, and an interactive seating planner whose sample table layouts and assignments persist in the current browser. These are demonstrations, not authenticated cloud services. Guest accounts, shared workspaces, invitations, live RSVP processing, payments, and vendor workflows are not active.

## Technology foundation

- Next.js App Router
- React and TypeScript
- Custom responsive design system
- Vercel hosting
- GitHub as the source of truth

Production URL: https://evendia.vercel.app  
Repository: https://github.com/engrken/evendia

## Local development

Requirements: Node.js 24.x and npm.

\`\`\`bash
npm install
npm run dev
\`\`\`

Open http://localhost:3000.

Before releasing changes, run:

\`\`\`bash
npm run typecheck
npm run build
\`\`\`

## Preview limitations\n\n- Event drafts and seating-demo changes are stored locally in the current browser only. They are not synchronized across devices or backed up by Evendia.\n- The guest directory and seating roster contain fictional sample people. Do not enter real guest or sensitive event information.\n- Account creation and sign-in are intentionally inactive until dedicated backend, authentication, email delivery, and tenant-isolation checks are complete.\n\n## Product documents

- [Product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Technical architecture](docs/ARCHITECTURE.md)
- [Development roadmap](docs/ROADMAP.md)

## Release principles

- Keep the \`main\` branch as the production source of truth.
- Avoid unnecessary preview deployments and duplicate production builds.
- Do not add database credentials, API keys, or private environment files to source control.
- Implement authentication, tenant isolation, authorization, and auditability before storing real customer or guest data.
- Keep guest information private by default. Public event pages must expose only information intentionally published by the event owner.
- Do not advertise planned workflows as available until they are implemented and verified.

## Brand

Evendia — Plan. Celebrate. Remember.
