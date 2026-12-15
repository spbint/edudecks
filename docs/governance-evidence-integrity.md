# Governance 2.4 — evidence integrity and audit trail

## Deployment

Requires the 2.3 family isolation migration first. Test with fresh synthetic identities. Run the 2.4 migration atomically in one transaction. Coordinate a write pause and client refresh during cutover. Old clients send bare source IDs and must refresh before sharing. Install only after a verified restore point and rehearsal on a representative disposable database. Check the request, submit, reply, file, review, export and registrar paths with real role enforcement before reopening. A successful web build does not apply the migration.

Run scripts/authority-enrolment/integrity-fixture.sql with psql -X -f on an empty disposable PostgreSQL cluster only. The script creates temporary stand-ins for prior RPCs in a rolled-back transaction. Run the review directory's Vitest suite separately. The fixture does not test hosted Auth, MFA or PostgREST.

## What the record means

New review events get an append-only SHA-256 fingerprint at transaction completion. The v1 input is the UTF-8 PostgreSQL JSONB array defined by revision_digest, including the enrolment, revision, actor, role, action, content, event time, request key, receipt fields, private origin and ordered file hashes. Preserve the encoding and test it across PostgreSQL upgrades. Earlier records retain their original status with no invented provenance.

Direct responses are guardian supplied. A server-copied example is distinguished from editable guardian-prepared selections. Source IDs and update times are ordered by selection and tied privately to the verified pairing. They do not grant an officer access to the original. A submitted PDF has its own file digest. Its contents and creator cannot be authenticated from the upload. The exported review displays the stored revision fingerprint, which does not sign the exported PDF. Changes to the family portfolio do not update past submissions. Correct mistakes through a new revision.

The database recomputes fingerprints before returning protected review data. A mismatch blocks the read with PT422. Stop using the copy, preserve existing records and access logs, isolate the case through the authorised hold process and compare against an independently protected backup. Never regenerate a fingerprint to clear an error. Before recovery, pause writes and preserve subsequent submissions. Rehearse recovery on a separate database and reconcile all revisions before reopening. Prefer a forward repair. Do not drop the history or restore over new evidence.

## Registrar operations

Open Workloads, expand the case audit trail and load activity. Pages show up to 50 events. The database retains actor IDs privately and returns role where recorded. Timestamps are stored as instants and displayed in the browser's local time. The log includes new review and pairing events, successful review retrieval calls (including polling), and log access. A request does not establish that a person read or downloaded an item. Failed transactions roll back their logs. No independent external log or key signature is provided. A privileged database operator remains inside the trust boundary. Assess retention, independent archival and polling costs before wider use.

## Lost account or replacement guardian

1. Record the incident in the restricted case process. An authorised administrator places a review hold and checks that access is suspended. Revoke compromised sessions through the identity provider. Do not send codes to an unverified replacement address.
2. Independently verify identity and legal authority under the applicable jurisdiction. Require a second authorised reviewer. Record the decision and time without copying unnecessary identity documents.
3. For recovery of the same identity, verify the stable user ID and current eligibility, re-establish authentication and check all memberships. Revoke disputed portfolio pairings before access resumes. Maintain the hold if identity or scope remains uncertain.
4. For a different guardian retain the original history under hold. Use a new enrolment and invitation, a fresh verified pairing and guardian confirmation. Never overwrite the previous guardian, match by name or email, or transfer private history automatically.
5. Confirm the former account cannot access the replacement case and the new account cannot browse the previous one. Record both checks before release. These are operator procedures, not an automated transfer tool.
