# Authority-led enrolment pilot

An authority is the organisational account holder. Its named administrator can open a learner enrolment before the guardian has ever used MyLearna. A guardian signs in as themselves, reviews the named authority and learner, and accepts the invitation. Their existing Homeschool profile, subscription, family memberships and portfolio do not change. A guardian without a personal workspace can activate an authority enrolment without buying a subscription.

## Pilot scope

- A verified partner organisation, named administrators with MFA, and one nominated guardian per learner enrolment. An administrator can create the enrolment, replace a pending invitation or close an enrolment. Invitations expire after seven days. Closing access to the software does not make a legal determination about a child's home education.
- Guardians can have several enrolments. Access checks use confirmed identity, organisation status and current enrolment. Each enrolment displays its authority account holder. An invitation opens no records until both the current verified email and the single-use invitation match.
- The invitation link is shown once for the administrator to deliver using the authority's approved private channel. The platform's separate authentication email proves control of the nominated mailbox. The authority verifies the adult's relationship and authority to act for the learner before nominating that contact.
- The staging pilot supports one evidence request and a human finding per enrolment. It makes no statutory determination. Billing, transfers and multiple guardians are outside this pilot. Family reports and private portfolio membership stay on their existing routes.

## Commission a partner in a test environment

Use a dedicated test project and fictional accounts to verify the workflow. Configure the application and Supabase public credentials for that same environment. On the protected Governance preview, use the dedicated mail function described below. Keep the Supabase service role inside Supabase. The app flag is `AUTHORITY_ENROLMENT_ENABLED=true`. With it absent or false the portal and sign-in API return 404. Database RPCs check the partner and current identity independently of this application flag. An empty or suspended partner roster grants no operational access. Disabling the UI alone is insufficient to suspend a live partnership.

1. Review and apply the new authority-managed enrolment migration to the test database. Confirm there are no unintended migrations in the planned operation.
2. Record partner approval outside this prototype, verify its designated officer and create a confirmed staff identity through the partner onboarding process. An operations administrator provisions the organisation under `authority_enrolment_private.organisations` with its stable UUID, display name and verification timestamp. They add the individual Auth user UUID to `authority_enrolment_private.staff`. The public application cannot verify its own organisation or appoint its own staff.
3. Enable Supabase TOTP for officers. Configure both the Invite user and Magic link email templates to deliver a numeric code via `{{ .Token }}`, using the partner-approved mail service. Preserve the other auth flows the project supports. Exercise both templates in a test mailbox before rollout.
4. The officer enters `/authority-service/office`, signs in, completes MFA, selects their authority and opens an enrolment. Deliver the invitation using a private channel after verifying the intended guardian. Keep invitation URLs, OTPs and practice records out of analytics, screenshots shared outside the pilot and support tickets.
5. The guardian opens their invitation, enters the nominated email and verifies the emailed code in the same tab. They review the learner and authority, then choose to accept. Returning guardians use `/authority-service/access`. Check the voluntary family login separately.
6. Verify another authority, an uninvited guardian, a replaced invitation and a closed enrolment each give the intended access result. Verify the privacy configuration and existing family journey in a browser. Confirm the contract, account recovery, retention and jurisdiction settings with the partner before activating any real family. In this slice, closure ends guardian access while the official enrolment and lifecycle events are retained. Apply the partner's agreed retention and disposal procedure operationally.

An officer reviews only assigned cases. Explicitly appointed registrars can manage enrolment metadata and reassign through the revision-checked API. Appointment alone confers no review access. The same individual cannot act as the guardian and reviewer for a case. Household members must never use a shared staff identity. Updating a guardian email or transferring an enrolment requires a separately verified workflow.

## Run the enrolment checks

Run `npx vitest run app/authority-service app/api/authority-service lib/authority-enrolment app/components/AuthorityApplicationSurface.test.tsx` for the interfaces, sign-in route and privacy boundary. Run `node --test scripts/authority-enrolment/test-database.mjs` for the database checks. Set `AUTHORITY_TEST_PG_BIN` to a local PostgreSQL binary directory and make the `pg` driver available to include the two-connection claim test. The native runner creates its own temporary database.

For partner acceptance, have a fictional officer open a learner file and deliver its invitation to a fictional guardian. Use separate browser profiles. Confirm the guardian sees only that learner, that a pre-existing private family portfolio stays private, and that closing the enrolment removes access on the next authenticated read.

## Restricted live trial on MyLearna.com

Use only fictional learners. The live pilot is opt-in on Vercel Production main with the MyLearna backend and AUTHORITY_ENROLMENT_ENABLED=private-pilot. Existing accounts sign in via /login and return to the office or guardian access page. A pending invitation stays in tab storage. No Governance mail service, new account registration, production template changes or service-role credential are needed. Only invite an existing test identity. The earlier staging mail instructions below apply only to the separate preview.

Open /authority-service/office, verify the trial authority and complete staff MFA before entering fictional data. MFA is attached to the same MyLearna identity. Use a second existing account for guardian testing. Verify no office access for an unrelated family and no access to private family records for the officer. Do not submit actual family data. The live trial does not authorise real partners or statutory use.

To stop the trial suspend the test organisation in the private schema first, verify access denial, then remove the production environment flag and redeploy. Preserve all records. Check migration history and object definitions before applying any DDL. Hosted migration tools may assign their own versions. Never replay existing migrations.

## Hosted Governance rehearsal

Use only fictional material and verified test mailboxes. The initial setup requires the enrolment migration followed by `20261213094438_authority_governance_reviews.sql`. Check the migration history before applying either. Never replay these on an already-migrated branch.

- Outside the restricted live trial, the review workspace is restricted to the intelligence-staging backend or HTTPS loopback.
- Only the `codex/authority-led-enrolment` Preview uses the dedicated staging mail function. Give this branch a sensitive server variable `AUTHORITY_PILOT_MAIL_SECRET` containing 32 random bytes encoded as lowercase hexadecimal. The Edge Function checks its SHA-256 digest. Keep the secret out of Git, browser code, logs and any general Preview configuration. Rotate the secret and pin together if either side changes.
- Deploy `supabase/functions/authority-pilot-mail/index.js` only on intelligence-staging. This function authenticates the calling server independently of the JWT gateway. It checks the exact backend, server credential and DB reservation before dispatch. The pre-provisioned officer's first verification and a new guardian use the invitation template. Subsequent sign-ins use the email OTP template. Public sign-ups stay unchanged.
- On the protected preview, `/api/authority-service/readiness` checks the server credential, staging reservation RPC with an empty recipient, and the email provider setting. It cannot prove delivery, numeric template content or a successful sign-in. Run `scripts/authority-enrolment/check-governance.sql` separately to verify grants, direct table denial and null-user behaviour.

### Staging authentication email configuration

The versioned Magic link and Invite templates in `supabase/templates` use `{{ .Token }}` and do not contain authentication links. The Governance sign-in accepts the code in the same tab. The staging-only Management API script updates only these two templates and subjects; it does not change redirects, OTP lifetime, MFA, SMTP, or any other setting. Confirm sign up is deliberately unchanged: the Governance flow does not call sign-up, and changing that shared template could break other staging sign-up clients expecting a link.

With a Supabase personal access token that has staging auth configuration read/write access in `SUPABASE_ACCESS_TOKEN`, run `node scripts/authority-enrolment/auth-email-config.mjs verify` to compare the hosted values, or use `apply` to update them and then read them back. The project reference is hard-coded to intelligence-staging. Never commit the token or print the Management API response: it may contain sensitive settings. Verification of configuration is not verification of delivery; complete the two-mailbox walkthrough below.

### Walkthrough with two identities

1. In the first browser profile, open `/authority-service/office`. Request a code for the assigned officer. Enter it in the same tab. Set up the authenticator app and confirm its code. Check that the correct test organisation appears.
2. Open an enrolment for a fictional learner using a different working email address for the guardian. Transfer the invitation privately. In a second, independently authorised browser profile open the invitation, request and enter the guardian's email code, confirm the details and accept.
3. From **Open review dashboard**, send a request with a focus, question and due date. Refresh the family dashboard. The guardian can add a new example without a Homeschool subscription. If the test account already has a fictional family portfolio on this backend, choose an eligible individual work sample. Confirm the intended learner and preview the copy before submitting. Journal photos and reflections are excluded. A separate optional image is re-encoded by the browser as PNG and stored with the receipt, up to 256 KiB. Review event data persists after closure.
4. Reload both dashboards. Check that the assigned officer sees only the selected content. Ask a follow-up, reply as guardian and record a reasoned finding as officer. Reopen in both sessions and compare the five events. Test reassignment, removal, sign-out and closure before real use.
5. Record evidence without emails, codes, invitations or personal information. Stop if the wrong authority, household or learner appears. Never change live family data to complete a test.

The pilot has no billing, formal compliance decisions or automatic access to a household portfolio. It requires a partner-approved access and retention model, independent privacy and security review, a verified mail service and an isolated production deployment plan before real children or agencies can use it.
