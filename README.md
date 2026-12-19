# Evendia

**Plan. Celebrate. Remember.**

Evendia is an event-management SaaS platform designed to bring event websites, invitations, guest management, RSVPs, seating plans, and planning workflows together.

The first complete product experience will focus on weddings. The shared platform architecture is intended to support birthdays, graduations, reunions, conferences, and other event types over time.

## Product status

The repository currently contains the initial web foundation and public product landing page. Guest accounts, event workspaces, invitations, RSVP processing, payments, vendor workflows, and the interactive seating planner are planned product capabilities—not yet live services.

## Technology foundation

- Next.js App Router
- React and TypeScript
- Custom responsive design system
- Vercel hosting
- GitHub as the source of truth

Production URL: https://evendia.vercel.app  
Repository: https://github.com/engrken/evendia

## Local development

Requirements: Node.js 20.9 or later and npm.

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

## Product documents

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
