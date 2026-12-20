import type {Metadata} from "next";
import {LegalPage} from "../legal/legal-page";

export const metadata:Metadata={title:"Privacy Notice",description:"How Evendia handles account, workspace, event, guest, invitation, and RSVP information."};

export default function PrivacyPage() {
  return <LegalPage title="Privacy Notice" description="How information is collected, used, stored, and shared when you use Evendia.">
    <div className="legal-draft-banner">
      <strong>INITIAL PUBLICATION DRAFT — OPERATOR DETAILS AND RETENTION SCHEDULE STILL TO BE COMPLETED</strong>
      This notice describes the current product and its planned data-governance controls. Before general customer onboarding, the platform operator must add its full legal name, business/contact address, privacy or Data Protection Officer contact channel, category-specific retention periods, and final processor arrangements, and obtain Philippine privacy-law review. Do not upload real guest or customer records while these items remain unfinished.
    </div>

    <section>
      <h2>1. Who is responsible for your information?</h2>
      <p>Evendia is an event-planning and event-website service operated through <a href="https://evendia.vercel.app">evendia.vercel.app</a>. The legal name and registered or service address of the person or entity operating the platform, together with its designated privacy contact, have not yet been finalized for this initial draft. Those details must be published here before general customer onboarding.</p>
      <p>For information that an organizer places in an event workspace (including guest lists and RSVP details), the organizer generally decides why the information is collected and who should receive it. Depending on the specific activity and applicable law, the organizer may act as the personal information controller and the Evendia operator may act as its personal information processor. The operator may separately control information needed to administer accounts, secure, support, and operate the platform. The precise legal roles depend on the actual service arrangement.</p>
      <p>For a question about a guest list, invitation, or RSVP for a particular event, contact that event's organizer first. For an Evendia account or workspace privacy request, the platform operator's direct privacy contact details must be added before this notice is treated as final.</p>
    </section>

    <section>
      <h2>2. Information the service may handle</h2>
      <ul>
        <li><strong>Account and profile information:</strong> email address, profile display name, account identifiers, authentication and session metadata. Password authentication is handled by the authentication provider; Evendia's application does not need to read or store your plain-text password.</li>
        <li><strong>Workspace and business information:</strong> workspace name and identifier, membership and role records, contact details, business legal and display names, entity type, registration authority and number, business address, and supporting registration documents submitted for verification (for example, DTI, SEC, CDA, BIR, or LGU records).</li>
        <li><strong>Event and website information:</strong> event title, type, date, venue, description, public-page text, template settings, and images that an authorized host uploads. A host must explicitly publish a public website and separately consent before a cover image is copied to the public media bucket.</li>
        <li><strong>Guest and invitation information:</strong> guest names, email addresses or phone numbers when supplied, household/group associations, guest type, organizer notes, invitation status and expiry metadata, and RSVP responses including attendance and plus-one responses.</li>
        <li><strong>Seating and activity information:</strong> room, table, seat and assignment records, version history, and security or audit records identifying account actions and their timestamps.</li>
        <li><strong>Support and security information:</strong> support messages you send, access and authorization events, rate-limit and abuse-prevention signals, and technical diagnostics needed to protect and maintain the service.</li>
      </ul>
      <p>Do not place government identification numbers, payment-card details, medical records, or other sensitive personal information in free-text event or guest notes unless the information is genuinely necessary, you have a lawful basis and authority to provide it, and the person concerned has received the required notice.</p>
    </section>

    <section>
      <h2>3. Why information is used</h2>
      <ul>
        <li>To authenticate accounts, maintain sessions, create workspaces, and apply workspace and event permissions.</li>
        <li>To provide event planning, website publishing, client access, guest invitations, RSVP collection, and seating features that a host chooses to use.</li>
        <li>To verify a workspace's submitted business details, protect users from impersonation or abuse, and keep a record of administrator decisions.</li>
        <li>To provide support, investigate faults, protect platform integrity, and maintain backup and recovery capability as those operational processes are completed.</li>
        <li>To comply with legal obligations and establish, exercise, or defend legal claims when necessary.</li>
      </ul>
      <p>The lawful basis depends on the purpose and the role of the relevant party. It may include steps needed to provide a requested service or perform a contract, compliance with a legal obligation, legitimate interests balanced against the individual's rights, or consent where consent is the appropriate basis. The login acknowledgement of this notice is not blanket consent for every kind of processing.</p>
    </section>

    <section>
      <h2>4. Organizers, clients, and guests</h2>
      <p>Organizers control their workspace and decide what event and guest details to add. An organizer is responsible for having the authority and lawful basis to collect and provide guest information, giving guests any notice required by law, keeping the information accurate, limiting access to people who need it, and responding to guest privacy requests that relate to the organizer's own use of the information.</p>
      <p>Event clients receive access only to event records explicitly assigned to their account. A client portal is read-only and is not intended to reveal guest contact lists or organizer controls. A guest invitation is a separate, recipient-scoped link. The public event website is limited to content the host has chosen to publish; it is not a public guest directory.</p>
      <p>Published event websites can be viewed by anyone who has the public URL. Private invitation URLs act like bearer links: anyone who obtains an active link may be able to view the invitation and submit the response allowed by that link. Hosts and recipients should share them carefully. Invitation links have expiry and revocation controls; the token itself is not stored as readable text in the database.</p>
    </section>

    <section>
      <h2>5. Service providers and disclosures</h2>
      <p>Evendia uses service providers to host and operate its application and data services. The current primary providers include:</p>
      <ul>
        <li><strong>Supabase:</strong> authentication, PostgreSQL database, and file storage. The production Supabase project is provisioned in Singapore (ap-southeast-1).</li>
        <li><strong>Vercel:</strong> application hosting, deployment, and delivery infrastructure for the website.</li>
        <li><strong>Google Fonts:</strong> delivery of the typefaces referenced by the public-facing interface.</li>
      </ul>
      <p>These providers may process information on systems located outside the Philippines, including in Singapore or other locations where their infrastructure operates. Appropriate contractual, organizational, and technical safeguards must be maintained for any processing or transfer. The final version of this notice should list the relevant provider entities, purposes, and transfer safeguards after the operator's contracts and configurations have been reviewed.</p>
      <p>Information may also be disclosed to the relevant workspace organizer or authorized workspace members, to a recipient when a user intentionally shares a public page or invitation link, to professional advisers or authorities where legally required, or to a successor in a lawful business reorganization subject to applicable privacy protections. Evendia does not sell personal information.</p>
    </section>

    <section>
      <h2>6. Public content, communications, and payments</h2>
      <p>A host-controlled public event website contains only the fields the host elects to publish. Unpublishing a website removes its public snapshot from the public route, but does not by itself mean that every associated private record or source image has been erased.</p>
      <p>Client invitations are currently shared manually by organizers; Evendia does not currently send client invitation emails or reminders. Public account registration remains disabled while verified email delivery and authentication redirect settings are being completed. The current product version does not process event payments or provide a vendor marketplace.</p>
    </section>

    <section>
      <h2>7. Retention, archiving, and deletion</h2>
      <p>Information should be kept only for as long as it is needed for the stated purpose or a lawful requirement. The product currently supports reversible event archiving: an archived event is hidden from active views but remains stored and may be restored by an authorized workspace user. Archiving is not deletion.</p>
      <p>Category-specific retention periods for account records, business-verification materials, event and guest records, audit logs, and any future backup copies have not yet been approved. No automatic workspace-erasure schedule or automatic data purge is enabled. This is an outstanding pre-onboarding governance item and must be completed before the service accepts general customer data.</p>
      <p>A workspace owner may submit a workspace-erasure request from the organizer workspace. The request is reviewed by an authorized platform administrator and its status and decision history are recorded. Submission, review, withdrawal, or closure of a request does not itself erase data. Any actual erasure or blocking decision must be handled separately after identity, authority, export, legal-retention, audit, and recovery checks are completed. Certain records may need to be retained where the law permits or requires it.</p>
    </section>

    <section>
      <h2>8. Security</h2>
      <p>Evendia uses role-based authorization, database row-level security, private storage for non-public files, scoped links, rate limits on public actions, and audit records for sensitive operations. Administrative access is separately granted and requires authenticator-based multi-factor verification. No online service can guarantee absolute security; users should protect their credentials and invitation links and promptly report suspected unauthorized access.</p>
    </section>

    <section>
      <h2>9. Your rights</h2>
      <p>Subject to the Data Privacy Act of 2012 and applicable limitations, individuals may have the right to be informed, access their personal information, request correction, object to certain processing, request erasure or blocking where legally available, claim damages where authorized by law, and exercise data portability rights where applicable. Consent may be withdrawn where consent is the basis for processing, without affecting processing already lawfully carried out before withdrawal.</p>
      <p>For guest/event information, contact the event organizer that collected it. For account or platform-operation information, the operator must publish a direct privacy contact before public onboarding. A request may require reasonable identity and authority checks. You may also contact the Philippine National Privacy Commission through its official website at <a href="https://privacy.gov.ph/" target="_blank" rel="noreferrer">privacy.gov.ph</a>.</p>
      <p>This section is a plain-language summary, not a waiver of any statutory right. See <a href="https://privacy.gov.ph/DATA-PRIVACY-ACT/" target="_blank" rel="noreferrer">Republic Act No. 10173</a> and the National Privacy Commission's <a href="https://privacy.gov.ph/implementing-rules-regulations-data-privacy-act-2012/" target="_blank" rel="noreferrer">Implementing Rules and Regulations</a>.</p>
    </section>

    <section>
      <h2>10. Children and other individuals' information</h2>
      <p>Evendia accounts are intended for adults who are able to enter into service terms. An organizer may have legitimate event-planning reasons to include a minor's name in an event guest list, but must have the authority and any required parent or guardian involvement, provide appropriate notice, and avoid collecting information about a child that is unnecessary for the event.</p>
    </section>

    <section>
      <h2>11. Changes to this notice</h2>
      <p>This notice may change as Evendia adds features, providers, and retention controls. Material changes will be reflected in a new version and the sign-in acknowledgement will be shown again. The current version is 2026-12-20-v1.</p>
    </section>

    <div className="legal-checklist">
      <p><strong>Items still required before general onboarding:</strong> publish the operator's legal identity and service address; designate and publish a privacy/DPO contact; approve retention periods by data category and backup type; review processor agreements and cross-border arrangements; and obtain a final Philippine privacy-law review.</p>
    </div>
  </LegalPage>;
}
