# Governance 2.5 — authority administration

The review dashboard has a separate panel per authorised organisation. Existing officers retain their individual assignments. A team is one region and department within a single authority. A team change never changes an assignment or grants its members access to each other's cases.

| Permission | Scope |
|---|---|
| Officer | Existing assigned-case workflow and individual scheduling |
| Supervisor | Officer plus active staff, open file and handover counts in their own team |
| Registrar | Existing allocation, matching and audit functions subject to conflicts and holds |
| Administrator | An independently designated registrar with staff management, jurisdiction template publication and administration history for one authority |

No role grants permission to browse family portfolios. Supervisory totals exclude holds and personal conflicts. Small teams can still make aggregate changes identifiable. Assess minimum reporting sizes with each partner.

## First-time setup by trusted operations

1. After independently verifying an authority and its nominated registrars, use the existing restricted staff provisioning process. Identify users by stable Auth UUID and organisation UUID. Keep secondary registrar cover. Confirm MFA and check conflicts. Record the independent approvals in the restricted operations register.
2. An authorised database operator sets manages_staff on the specific active registrar row after approval. No migration promotes anyone. The administration UI cannot grant registrar or administrator status or change protected staff. Privileged staff suspension and handover remain operations responsibilities.
3. For each new officer, verify identity, employment and the authority mandate independently. Provision a confirmed Auth identity with verified MFA through the approved identity process. Operations records a short-lived staff_clearances row with authority_id, user_id, approved_by and expires_at. The approver is a different person from both the candidate and activating administrator. Review this private list operationally. The application cannot search for arbitrary email addresses or create Auth accounts.
4. On the signed-in review dashboard open Manage authority. Create a region/department, then open Staff and permissions. Choose a cleared account and team, and activate the officer. The clearance is consumed once. A suspended officer needs fresh clearance and resolution of outstanding assignments before returning.
5. Publish a shared template with the jurisdiction and policy version in the label. Officers select it through Review plans. Publication adds a template, leaving previously saved wording and schedules intact. Templates are selectable guidance. They do not automatically establish legal compliance or enforce a deadline.

## Departures

Suspend access first for urgent departures. Existing open cases stay assigned and unissued plans require attention. For a planned transfer, select a receiving officer and confirm. The transaction checks the roster version and fingerprint of the open assignment IDs and revisions. It uses the existing registrar reassignment function for each case. A conflict, hold, stale selection or ineligible recipient rolls back the whole operation including any combined suspension. A prior separate suspension remains effective. Use individual reassignment for eligible cases when a bulk move is blocked. Escalate held cases under the recovery procedure.

Review future schedules with the new officer. Cancel obsolete dates and explicitly authorise replacements. The application never silently transfers scheduling authority. Refresh dashboards after changes. For full departure from the organisation also revoke identity sessions through the authorised identity process. Suspension here applies to one authority only.

## Verification and release gates

Run the review Vitest suite. On an empty disposable PostgreSQL cluster only, run node scripts/authority-enrolment/admin-fixture.mjs | psql -X -v ON_ERROR_STOP=1 from the repository root. The rollback test uses the synthetic pairing schema, real permission and reassignment functions and simulated identity and session checks.

Apply the 2.3, 2.4 and 2.5 migrations in order only after approval, a verified backup and a recovery rehearsal. Apply each atomically. Coordinate the application rollout. Publication via the former officer template command is disabled and requires a designated administrator. Confirm the administrator is ready before reopening. Validate hosted MFA, suspension, role boundaries across two synthetic authorities, held cases, reassignment and scheduled dispatch before live use. Verify administrative and case audit events. Keep the database intact if rolling back the UI. Do not revert permissions or drop audit history to restore an older workflow.

