# Evendia — Business Verification

## Purpose

Business verification lets a workspace owner/admin provide DTI, SEC, CDA, BIR, LGU, or other supporting registration evidence so Evendia can review the business identity associated with that workspace.

A verified status means the submitted supporting documents were reviewed by an authorized Evendia platform administrator. It is not a government certification, legal opinion, guarantee of service quality, or a numeric trust score.

## Tenant workflow

1. A workspace owner/admin opens **Business verification** from the organizer workspace.
2. They enter the registered legal name, public/business name, entity type, issuing authority, registration number, and registered address.
3. They save the profile, then attach up to five PDF/JPG/PNG documents. Each file is limited to 10 MB.
4. They submit the application. Business details and documents are locked while the status is pending.
5. The platform administrator can approve, request more information, or decline the submission. A correction request or decline requires an explanatory note.
6. When more information is requested, the owner/admin can edit the profile, add/remove documents, and submit again.

## Statuses

| Status | Meaning |
| --- | --- |
| Draft | Details saved but not submitted |
| Under review | Submitted and awaiting platform review |
| Changes requested | Reviewer needs corrected details or additional evidence |
| Verified | Reviewer approved the submitted documents |
| Not approved | Reviewer declined the submission; the workspace may update and resubmit |

## Document privacy and authorization

- Documents are stored in the private `evendia-business-verification` Storage bucket.
- Accepted file formats: PDF, JPEG, PNG. Maximum five documents and 10 MB per file.
- Direct Data API access to business verification, document metadata, and audit tables is revoked.
- Workspace owners/admins may upload/read their own workspace's documents while the application is editable.
- Platform document access and review actions require an explicit platform-admin grant plus an AAL2/TOTP session.
- Admin document previews use short-lived signed URLs with a five-minute expiry.
- The bucket is not public and is not connected to the event website's public media bucket.

## Audit and review

The audit trail records profile saves, document uploads/removals, submissions, and platform decisions. The review queue includes only submitted applications. Administrators must record a reason when requesting changes or declining a submission.

## Release boundary

The feature is implemented and its production database schema is deployed. Production currently has no Auth users or workspaces, so authenticated tenant submission, Storage upload, and administrator review acceptance still require trusted organizer/platform-admin accounts. No test accounts, sample workspaces, or business records were created. Public registration and email/SMTP remain disabled.
