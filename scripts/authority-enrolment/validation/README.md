# Governance 2.6 · two-authority validation

This is a synthetic integration test of the Governance migrations and ReviewDesk. It has no hosted mode. It starts an empty PostgreSQL cluster, Supabase Auth, a local test SMTP inbox and PostgREST on loopback. Credentials and record IDs are generated per run. No actual families, external messages, browser profiles or hosted databases are required.

## Run

Use a disposable Linux x86-64 workspace, Node 24, a non-root account, curl, tar, xz and sha256sum. Install the repository dependencies at the root first. Keep production environment files out of this workspace. The validation dependencies and executables stay in this directory. The installer verifies a pinned Auth archive. The first run fetches and verifies PostgREST if absent.

```sh
cd scripts/authority-enrolment/validation
npm install
sh install.sh
npm run browser
```

Use npm test for the API-only path. The browser command includes the API tests. Both must run with the ordinary project tree, including public/branding. No hosted URL or service credential should be supplied. The generated test database is removed when the process exits normally or an assertion fails. Use a fresh workspace after an interrupted run.

## Results against ce4dd4c

Both workflows passed on disposable PostgreSQL 17 with local Supabase Auth 2.199.0 and PostgREST 16.8. Ten Governance migrations were applied in order. Each authority had distinct administrator, registrar, supervisor, officer, replacement officer and guardian accounts. The two learner names and household display names deliberately matched.

| Stage | Assertions exercised |
|---|---|
| Identity | Email OTP in a local inbox, staff TOTP, refusal of lower-assurance administrator access, independent clearance and team totals |
| Enrolment | Cross-office creation refused, invitation bound to guardian, replay refused, independent registrar verification and guardian confirmation |
| First review | Policy selection, portfolio source binding, wrong learner refused, idempotent retry, question and reply |
| Handover | Former officer's current session refused, replacement records a decision, prior seals preserved, both roles see the same fingerprints |
| Notifications | Request, submission, question, reply after reassignment and outcome addressed to the expected recipients, with queue acknowledgement and no immediate duplicate |
| Privacy | Unassigned, low-assurance and other-authority reads refused, registrar-only audit, separate queues, private journal marker excluded |
| Chromium | Guardian at 390×844 and replacement officer at 1366×844 for both authorities, no horizontal overflow on the completed review, four initial PDFs |
| Second cycle | Desktop request, phone-width direct response with guardian and learner reflections, outcome, reload and cumulative PDF for each authority |
| Hold | Guardian and officer lost queue, review and file access, registrar audit refused, second authority retained version 8 and its original submission fingerprint |

## Limits and release decision

The Homeschool tables are a minimal fixture. Case setup and the first cycle use authenticated HTTP RPCs. The browser loads the actual review component and PDF exporter in Vite. A test bridge passes RPCs through the isolated session and substitutes the Auth listener. These are not hosted Next.js sign-in or middleware tests. PDF assertions inspect the initial download signature and size, text supplied to the renderer, and the cumulative download filename and rendered content. Visual pagination and print quality still need review.

OTP messages use a test template. Notification acknowledgements simulate provider acceptance. No external email delivery, live scheduler, real Safari, production data migration or backup restore was exercised. Keep the draft unmerged until an authorised hosted rehearsal verifies these deployment-specific boundaries and recovery. No application permissions, live accounts or migrations are changed by this test release.

