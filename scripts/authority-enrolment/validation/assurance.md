# Governance 3.9 pilot operations

Use fictional data only. Record the release commit, authority, UTC time, operator role and outcome in the restricted operations log. Keep evidence, account identifiers, tokens and message content out of support tickets.

## Registrar checks

1. Select the intended authority and open Assurance. Run checks after a handover and before a demonstration. An empty cohort gives no evidence about seal coverage. Counts exclude holds and conflicts with the signed-in registrar.
2. Reconcile the active staff and registrar counts with the authorised roster. Ask an administrator to investigate unexpected differences. For uncovered assignments use Assignments and connections, verify the replacement officer and rerun checks.
3. Investigate missing seals or unmatched audit records before relying on affected reviews. Preserve the original records. Have the authorised incident lead scope the issue through restricted audit records and existing integrity checks. Never regenerate historical seals to clear a warning.
4. Treat retrieval counts as requests. Automatic refresh, case composition and histories returned after a write count as retrievals. The audit tracks successful thread and attachment responses from 3.9 onward. It does not record denied attempts or prove that a person read the content.
5. Review expired invitations and closed records against an approved schedule. The age of a record alone does not authorise disposal. Check holds separately with the records owner. No automated disposal is enabled.

## Incident and recovery procedure

If access appears incorrect, stop affected pilot activity, notify the designated incident lead privately, preserve timestamps and logs, and have an authorised administrator contain access. Verify scope before resuming. Document the action, affected time range, review outcome and sign-off. Use the authority's approved escalation and notification process.

Run node scripts/authority-enrolment/validation/run.mjs in the disposable validation environment. It starts local Auth, PostgREST and PostgreSQL with synthetic users. It compares assignments, holds, registration events, audit entries, workflow revisions, visits, correspondence fingerprints and review seals after restoring a cold copy to a separate directory. Recheck allowed and denied reads. The drill does not exercise provider backups.

Before live learner data, obtain an approved recovery time and recovery point target. In a separately authorised isolated project with outbound delivery disabled, restore a provider backup, record the backup timestamp, time to usable service and last recovered event. Compare a protected pre-restore manifest, verify attachments and authentication separately, check holds and cross-authority denials, and record exceptions. Do not replace production during a drill. Obtain sign-off from the service owner and records owner before any cutover.

## Release and rollback

Apply governance_assurance after governance_workflow. Match provider-generated ledger versions to repository migration content before replay. If the UI fails, revert the application release first. Preserve audit rows and workflow history. The database changes are compatible with the previous UI. Investigate failed audit writes before resuming message access.

## Outstanding evidence for real-data use

- Authority approval of privacy handling, hosting, data flows, retention periods, disposal, preservation and incident responsibilities.
- Named incident and recovery leads, documented contact paths and a completed hosted restore exercise against agreed targets.
- Independent review of security and operational controls. The Assurance page does not certify compliance.
