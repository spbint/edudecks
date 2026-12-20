# Tasmania 4.3 private rehearsal

Use /authority-service/tasmania for saved fictional cases. The separate 4.2 demonstration remains unsaved. No real learners, legal decisions, external delivery or production registration are supported.

An authorised operator must independently verify an entirely fictional claimed enrolment in a verified fictional organisation and four distinct accounts. Use the existing guardian, a non-registrar assigned officer, an independent confirmed reviewer with MFA and a registrar with MFA. The reviewer must have no staff membership in that authority. Never reuse existing family cases. The database cannot determine whether free text describes real people.

After approval, the operator records the enrolment ID and council user ID in authority_enrolment_private.tas_pilot with fictional explicitly true. Set previous_expiry only for renewals. Check the mapping before enabling it. There is no self-enrolment. Disable the mapping to stop future access. Preserve event history and use the existing review hold for disputed cases.

1. Submit a program as the family. Record a late acceptance if required.
2. Refer for preliminary advice if considering provisional approval, or proceed directly to assessment.
3. Submit the officer report. Verify that only the referred version is available to the reviewer and that access ends after advice.
4. Request amendments and repeat assessment or record a determination. Check the draft, revise supplementary text if necessary and release to the internal inbox. Confirm the family sees only released correspondence and its submissions.
5. Record approved outcomes in the pilot history. Refusals have no registration step. There is no write to the general registration register.

Run node scripts/authority-enrolment/validation/run.mjs using the disposable validation environment. Before operational use, independently review access, retention, notice wording, statutory time limits and review rights. Reconcile hosted migration timestamps against the release commit before future schema pushes.

## 4.4 browser acceptance rehearsal

Run `node scripts/authority-enrolment/validation/run.mjs --tas-browser` in the disposable Linux validation environment with Next 16, React, TypeScript, playwright-core and @sparticuz/chromium available. Run the default command separately for the original competing-write and revocation checks. No hosted credentials are needed.

The browser variant uses the north fixture for four authenticated actors in separate Chromium contexts. It exercises the actual Tasmania page, server action and components against local Auth, PostgREST and PostgreSQL. Local test mailboxes and TOTP establish the sessions. A loopback adapter replaces the hosted cookie integration, feature configuration, root layout and MFA screen. The test does not exercise hosted email, enrolment screens, Vercel middleware or browser MFA entry.

Check for 14 attributed events, two versions, a hidden draft, a released family notice and a completed pilot register entry. The south fixture runs the refusal path through the API. The final cold restore compares saved histories. The local fixtures expire with the run.

### Hosted acceptance still required

Use an approved staging deployment matching the release and verify its database target and outbound mail controls. Confirm four separate authorised test inboxes. Have the officer, council reviewer and registrar enrol MFA independently. Follow the steps above with fictional content only, checking each handover in a fresh session. Record the release, date, role, outcome and exceptions without credentials or case text. Compare the event count and version, disable the pilot mapping and recheck access. Obtain operator sign-off separately.

## Hosted rehearsal with automatic role binding

For the prepared fictional authority use the staging deployment and open /authority-service/tasmania after signing in via /authority-service/access. Start with the registrar. The operator provisions the four distinct addresses privately before the rehearsal. Participants cannot choose roles. An address is bound to the verified account ID when accepted. Plus aliases share a mailbox and are suitable only for one operator rehearsing fictional roles.

1. The existing registrar verifies MFA and selects Start rehearsal. No background mail is sent.
2. The officer and reviewer independently verify email, enrol MFA and accept their assigned roles. Use separate browser profiles or sign out fully between roles. These assignments grant no general office permissions.
3. The registrar refreshes setup and creates the invitation. Copy the one-use link before leaving the tab. Replace it if lost. Each invitation expires in seven days.
4. The family opens the invitation in a separate signed-out session with preview access. Sign in with the assigned family address and explicitly accept. This activates the case in the same transaction. Open Tasmania cases and THEAC referrals.
5. Follow the 14-action browser sequence above. Check the registrar count, family notice, version history and reviewer queue. End rehearsal only after recording the results. This closes the case unless already closed or blocked, disables pilot access and preserves history. Account identities and existing authority memberships remain.

The intake tables are private and empty by default. Only the designated empty fictional staging roster is migrated. The earlier manual enrolment instructions remain for legacy cases only. Never seed a live family or a real officer into this rehearsal.
