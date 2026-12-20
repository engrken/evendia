import type {Metadata} from "next";
import {LegalPage} from "../legal/legal-page";

export const metadata:Metadata={title:"Terms of Service",description:"The terms that apply when organizers, clients, and guests use Evendia."};

export default function TermsPage() {
  return <LegalPage title="Terms of Service" description="The rules for using Evendia's event-planning, event-website, invitation, guest, RSVP, and seating services.">
    <div className="legal-draft-banner">
      <strong>INITIAL PUBLICATION DRAFT — OPERATOR DETAILS AND FINAL LEGAL REVIEW PENDING</strong>
      These initial terms are written for the current pre-launch product. The platform operator's legal name, business address, support contact, final liability language, and category-specific retention rules must be completed and reviewed before general customer onboarding. Nothing here removes rights that cannot legally be waived.
    </div>

    <section>
      <h2>1. About these terms</h2>
      <p>These Terms of Service apply when you access Evendia at <a href="https://evendia.vercel.app">evendia.vercel.app</a>, use an organizer or client portal, publish an event website, or use a private guest invitation. By continuing through the sign-in acknowledgement, you confirm that you have reviewed the current Privacy Notice and agree to these Terms.</p>
      <p>The legal name and service address of the person or entity operating Evendia, and its official support contact channel, have not yet been finalized in this initial draft. Those details must be published before general customer onboarding.</p>
    </section>

    <section>
      <h2>2. Who may use the service</h2>
      <p>You must be at least 18 years old and legally able to accept these Terms to create or manage an Evendia account. If you use Evendia for a business, organization, client, or another person, you confirm that you are authorized to act for them and that your actions do not exceed that authority.</p>
    </section>

    <section>
      <h2>3. Accounts and access portals</h2>
      <ul>
        <li><strong>Organizers and workspace owners:</strong> create workspaces and manage events, teams, event content, and the records permitted by their assigned role.</li>
        <li><strong>Workspace members:</strong> may access only the workspaces and features granted to their role. Owners and administrators are responsible for granting and removing access appropriately.</li>
        <li><strong>Event clients:</strong> may view only events specifically assigned to their account. Client access does not make the client a workspace owner or grant access to guest contact lists.</li>
        <li><strong>Guests:</strong> access a private invitation using a link supplied by the host. A guest does not receive an organizer account merely by opening an invitation.</li>
        <li><strong>Platform administrators:</strong> are separately authorized for platform operations and do not receive workspace access merely because of their platform role.</li>
      </ul>
      <p>You must provide accurate account information, protect your password and active sessions, and promptly report suspected compromise. Do not share credentials, impersonate another user, bypass role restrictions, or attempt to obtain access to another workspace.</p>
    </section>

    <section>
      <h2>4. Organizer responsibilities and event data</h2>
      <p>As an organizer, you are responsible for the event details, guest information, uploaded files, public-page content, and instructions you provide. You must have the right or authority to use and publish that content, and a lawful basis to collect, store, disclose, and use personal information about guests, clients, vendors, or other people.</p>
      <p>You must give guests and other affected people any privacy notice required by applicable law; collect only information that is relevant to the event; keep it reasonably accurate; limit team access; honor valid requests; and avoid placing passwords, payment-card details, government identification data, or unnecessary sensitive personal information in event notes or uploads.</p>
      <p>Business-verification documents must relate to the business represented in the workspace and must be submitted by a person authorized to provide them. A verification decision is a platform trust check based on the material available; it is not a government endorsement, guarantee of solvency, or certification of every service the business provides.</p>
    </section>

    <section>
      <h2>5. Public websites, private invitations, and user content</h2>
      <p>You retain ownership of the content you upload or create, subject to rights held by third parties. You grant the Evendia operator a limited, non-exclusive permission to host, process, display, reproduce, and deliver that content only as needed to provide, secure, and support the features you use.</p>
      <p>Only content you choose to publish is intended to appear on a public event website. You are responsible for checking the page before publishing, confirming that you have image and content rights, and obtaining any required consent before making a person's image or details publicly available. Unpublishing a page does not automatically erase all private workspace records or original uploaded files.</p>
      <p>An invitation URL is a private access credential. Anyone who obtains an active invitation link may be able to view the invitation and submit the response allowed by that link. Share links only with the intended recipient, do not post them publicly, and ask the host to revoke or replace a compromised link. Invitations may expire or be revoked.</p>
    </section>

    <section>
      <h2>6. Acceptable use</h2>
      <p>You may not use Evendia to violate law or another person's rights; upload malicious code; scrape, probe, or disrupt the service; bypass authentication or rate limits; send spam or unsolicited bulk communications; impersonate a business or individual; publish unlawful, misleading, or abusive content; or use the platform to expose another person's personal information without authority.</p>
      <p>You must not attempt to reverse engineer, copy, resell, or exploit the service except where applicable law permits. We may investigate credible reports of abuse and restrict access when reasonably necessary to protect users, the platform, or third parties.</p>
    </section>

    <section>
      <h2>7. Features, availability, and third-party services</h2>
      <p>Evendia's features may change during pre-launch development. We may correct defects, update interfaces, limit a feature, or temporarily suspend access for maintenance, security, or legal reasons. We do not promise uninterrupted availability or that every feature will be suitable for a particular event workflow.</p>
      <p>Evendia is planning and coordination software. It does not itself provide venues, catering, photography, transport, entertainment, insurance, legal services, or other event-vendor services. You are responsible for selecting, contracting with, and supervising vendors and for checking event details, guest communications, seating capacity, and real-world arrangements.</p>
      <p>The current product version does not process event payments, provide a vendor marketplace, or send client invitation emails and reminders. Do not treat future roadmap items as available until they are expressly released.</p>
    </section>

    <section>
      <h2>8. Privacy, archiving, and data requests</h2>
      <p>The <a href="/privacy">Privacy Notice</a> explains how personal information is handled and what rights may apply. Organizers remain responsible for information they submit about guests and clients.</p>
      <p>Event archiving is reversible and does not delete the event or its associated records. A workspace owner may submit a workspace-erasure request for review. A request or its administrative review does not automatically delete data. No automatic workspace purge is enabled; any future erasure process will require separate retention, legal, export, audit, and recovery controls.</p>
    </section>

    <section>
      <h2>9. Intellectual property and feedback</h2>
      <p>Evendia's software, brand, interface, and service materials are owned by or licensed to the platform operator and are protected by applicable intellectual-property laws. These Terms do not transfer ownership of the platform to you. You may send suggestions or feedback; we may use them to improve the service without an obligation to you, provided we do not disclose your confidential information or claim ownership of your event content.</p>
    </section>

    <section>
      <h2>10. Suspension and termination</h2>
      <p>You may stop using the service and may ask the workspace owner to remove your workspace membership. We may suspend or restrict an account when reasonably necessary for security, suspected abuse, legal compliance, non-payment if paid features are introduced later, or a material breach of these Terms. Where practical and lawful, we will provide notice and an opportunity to address the issue.</p>
      <p>Ending access does not automatically erase records that must be retained for legitimate operational, security, legal, dispute-resolution, or recovery reasons. Applicable statutory rights remain unaffected.</p>
    </section>

    <section>
      <h2>11. Disclaimers and liability</h2>
      <p>The service is provided on an evolving basis during its pre-launch stage. To the extent permitted by law, we do not warrant that every event plan, public page, RSVP, invitation, seating chart, or third-party integration will always be available, uninterrupted, error-free, or suitable for every purpose. You should keep your own records of critical event arrangements and confirm important details directly with guests and suppliers.</p>
      <p>Nothing in these Terms excludes or limits liability, consumer protection, privacy rights, or remedies that cannot be excluded or limited under applicable law. Any final allocation of responsibility and any lawful liability limits must be completed in the final version after legal review.</p>
    </section>

    <section>
      <h2>12. Changes to these Terms</h2>
      <p>We may update these Terms as the product, law, or operating arrangements change. Material changes will be reflected in a new version and users will be asked to acknowledge the new version when signing in. Continued use after a change will be governed by the updated Terms to the extent permitted by applicable law. The current version is 2026-12-20-v1.</p>
    </section>

    <section>
      <h2>13. Governing law and contact</h2>
      <p>These Terms are intended to be governed by the laws of the Republic of the Philippines, subject to mandatory rules that apply to you and any non-waivable rights. Disputes will be handled by a court or tribunal with proper jurisdiction under applicable law.</p>
      <p>The operator's legal name, service address, and official support channel must be published before general customer onboarding. For an event-specific issue, contact the organizer who invited you. For an Evendia account issue, use the official platform contact channel once it is published in the final Terms.</p>
    </section>
  </LegalPage>;
}
