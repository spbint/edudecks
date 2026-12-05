# Authority-led enrolment pilot

An authority is the organisational account holder. Its named administrator can open a learner enrolment before the guardian has ever used MyLearna. A guardian signs in as themselves, reviews the named authority and learner, and accepts the invitation. Their existing Homeschool profile, subscription, family memberships and portfolio do not change. A guardian without a personal workspace can activate an authority enrolment without buying a subscription.

## Pilot scope

- A verified partner organisation, named administrators with MFA, and one nominated guardian per learner enrolment. An administrator can create the enrolment, replace a pending invitation or close an enrolment. Invitations expire after seven days. Closing access to the software does not make a legal determination about a child's home education.
- Guardians can have several enrolments. Access checks use confirmed identity, organisation status and current enrolment. Each enrolment displays its authority account holder. An invitation opens no records until both the current verified email and the single-use invitation match.
- The invitation link is shown once for the administrator to deliver using the authority's approved private channel. The platform's separate authentication email proves control of the nominated mailbox. The authority verifies the adult's relationship and authority to act for the learner before nominating that contact.
- Official submissions, regulator findings, authority billing, inter-authority transfers and support for multiple guardians on one enrolment are later capabilities. Family reports and private portfolio membership stay on their existing routes.

## Commission a partner in a test environment

Use a dedicated test project and fictional accounts to verify the workflow. Configure the application and Supabase public credentials for that same environment. Supply the service role key only to the server. The app flag is `AUTHORITY_ENROLMENT_ENABLED=true`. With it absent or false the portal and sign-in API return 404. Database RPCs check the partner and current identity independently of this application flag. An empty or suspended partner roster grants no operational access. Disabling the UI alone is insufficient to suspend a live partnership.

1. Review and apply the new authority-managed enrolment migration to the test database. Confirm there are no unintended migrations in the planned operation.
2. Record partner approval outside this prototype, verify its designated officer and create a confirmed staff identity through the partner onboarding process. An operations administrator provisions the organisation under `authority_enrolment_private.organisations` with its stable UUID, display name and verification timestamp. They add the individual Auth user UUID to `authority_enrolment_private.staff`. The public application cannot verify its own organisation or appoint its own staff.
3. Enable Supabase TOTP for officers. Configure both the Invite user and Magic link email templates to deliver a numeric code via `{{ .Token }}`, using the partner-approved mail service. Preserve the other auth flows the project supports. Exercise both templates in a test mailbox before rollout.
4. The officer enters `/authority-service/office`, signs in, completes MFA, selects their authority and opens an enrolment. Deliver the invitation using a private channel after verifying the intended guardian. Keep invitation URLs, OTPs and practice records out of analytics, screenshots shared outside the pilot and support tickets.
5. The guardian opens their invitation, enters the nominated email and verifies the emailed code in the same tab. They review the learner and authority, then choose to accept. Returning guardians use `/authority-service/access`. Check the voluntary family login separately.
6. Verify another authority, an uninvited guardian, a replaced invitation and a closed enrolment each give the intended access result. Verify the privacy configuration and existing family journey in a browser. Confirm the contract, account recovery, retention and jurisdiction settings with the partner before activating any real family. In this slice, closure ends guardian access while the official enrolment and lifecycle events are retained. Apply the partner's agreed retention and disposal procedure operationally.

The office is a partner administrator's register for that organisation. Future caseworker roles require explicit case assignments and narrower access before those roles are enabled. Household members must never use a shared staff identity. Updating a guardian email or transferring an enrolment requires a separately verified workflow.

## Run the enrolment checks

Run `npx vitest run app/authority-service app/api/authority-service lib/authority-enrolment app/components/AuthorityApplicationSurface.test.tsx` for the interfaces, sign-in route and privacy boundary. Run `node --test scripts/authority-enrolment/test-database.mjs` for the database checks. Set `AUTHORITY_TEST_PG_BIN` to a local PostgreSQL binary directory and make the `pg` driver available to include the two-connection claim test. The native runner creates its own temporary database.

For partner acceptance, have a fictional officer open a learner file and deliver its invitation to a fictional guardian. Use separate browser profiles. Confirm the guardian sees only that learner, that a pre-existing private family portfolio stays private, and that closing the enrolment removes access on the next authenticated read.
