# MyLearna Governance 2.3 — ownership and access

Status: design and database implementation for review. No existing identity or household is a fixture. Do not infer or backfill a connection from names, an email address, payment, an invitation, or old evidence.

## Ownership

| Boundary | Authoritative record | Access |
| --- | --- | --- |
| Identity | Auth user ID and current session | OTP proves mailbox access. An email may change. |
| Authority | Organisation, staff membership, registrar role and officer assignment | Staff permissions are organisation-specific. Require live session, MFA and conflict checks. |
| Registration | Authority enrolment and claimed guardian ID | One registration can operate independently even if no portfolio exists. A new guardian identity requires a new enrolment. |
| Homeschool | Family membership, learner ID and family ID | Families control their journal, calendar, files and reflections. An authority cannot create a learner in a family. |
| Connection | Versioned proposal, registrar verification, guardian confirmation | Only the exact approved tuple can supply portfolio imports. |
| Review | Request, evidence snapshot, receipt and outcome | Assigned staff review what was submitted. Changes to a journal never rewrite a submission. |
| Billing | Future payer and entitlements | A sponsor may cover fees. Payment must never grant authority or portfolio access. |

## Permitted journeys

- Homeschool alone requires no authority registration.
- Governance alone supports invitations, requests, direct submissions and outcomes without a paid family account.
- Connected mode adds optional imports. A guardian selects an existing individual learner from inside an authorised family workspace. The authority never receives a household directory.
- A person can manage several households. Keep the selected workspace and registration explicit in navigation, storage and cache keys. Clear stale selections and pending previews when identity, household, role or learner changes.

## Connection contract

1. The guardian starts authority_propose_pairing with the chosen registration, family and child IDs. The server checks role and membership. A pending proposal grants no access.
2. A registrar independently verifies the proposed relationship. authority_verify_pairing requires the exact proposal ID, registration ID, a case reference, registrar access and MFA. A reference records the external check. It cannot itself prove the relationship. Never present an ID alone as evidence.
3. The guardian uses authority_review_connection to inspect both labels, then confirms the exact proposal and both IDs. No implicit connection on submission. A historic family_links row alone grants nothing.
4. Import checks require current membership, role, open enrolment, matching household and child and confirmed, unrevoked proposal. Server checks apply to the selected source IDs. Manual uploads, PDFs and edited descriptions remain user-supplied content. Never claim automatic provenance for them.
5. The guardian or authorised registrar may revoke the proposal. Preserve timestamps and actor IDs. A new proposal requires both approvals again. A confirmed registration cannot be redirected to a different learner. Correct mistakes under hold with a fresh case.
6. A case hold restricts both sides, attachments, queues and dispatch. It preserves earlier events. Restrict hold operations to trusted operators. Already downloaded copies and sent mail cannot be recalled.

## Pilot walkthrough

1. In My Portfolio select an individual learner, open Connect portfolio to an authority, select the registration and check the displayed names. Confirm and request verification. The registration name must match the full learner name as an additional check. Name differences require manual review.
2. Open the request in Governance and select Check verified connection. Use an approved channel to match the displayed request reference to the registration with the registrar. Never provide an OTP. No automated email is sent by this step.
3. In the registrar dashboard open View connection requests. Verify the guardian and child against the independent record. Record the case reference and confirm, or decline the request. The reference is for matching only and cannot replace the independent check.
4. The guardian checks the connection again, reviews the family and learner and confirms. Unconfirmed requests expire after 168 hours from proposal. Confirmed links do not expire on this timer. A membership gap, revocation or removal of the parent or owner role requires new verification.
5. For loss of mailbox access, stop imports, use the existing registration closure or an operator hold according to policy, verify the replacement independently and issue a fresh registration. No automatic transfer of submissions, logins or portfolio access. Escalate disputed identity or custody rather than releasing any history.

## Before deployment

- No manual inserts of approved rows. Check the proposed seven-day expiry and the recovery procedure with each authority. Add durable source references and snapshot integrity checks before representing imports as verified evidence.
- Exercise concurrent revocation, session expiry, reassignment, alerts, cache clearing, file download, PDF export and two-authority boundaries in a full integration environment. Confirm migration dependencies and older clients. No live household or mailbox is required for database tests.
- Separately review any suspected historical disclosure with an authorised operator. Do not use account cleanup as a migration or automatically release a hold.
